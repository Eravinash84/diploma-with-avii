const crypto = require('crypto');
const QRCode = require('qrcode');
const config = require('../config');
const { getSettingsMap } = require('../db');

function generateOrderCode() {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BTEUP-${Date.now().toString().slice(-6)}-${rand}`;
}

function buildUpiIntentUri({ upiId, payeeName, amountInr, orderCode, note }) {
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    tr: orderCode,
    tn: note || `Order ${orderCode}`,
    am: Number(amountInr).toFixed(2),
    cu: 'INR',
  });
  return `upi://pay?${params.toString()}`;
}

async function createCheckoutSession({ db, order, material }) {
  const settings = getSettingsMap(db);
  const activeProvider = settings.active_payment_provider || config.payment.provider || 'direct_upi';

  if (activeProvider === 'razorpay') {
    if (!config.payment.razorpayKeyId || !config.payment.razorpayKeySecret) {
      throw new Error(
        'Razorpay mode is selected, but RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are missing in .env.'
      );
    }

    // Standard Razorpay Orders REST call using built-in fetch (Node 18+/26)
    const authToken = Buffer.from(
      `${config.payment.razorpayKeyId}:${config.payment.razorpayKeySecret}`
    ).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(Number(order.amount_inr) * 100),
        currency: 'INR',
        receipt: order.order_code,
        notes: {
          material_id: String(material.id),
          material_title: material.title,
        },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Razorpay order creation failed: ${text}`);
    }

    const rzpOrder = await response.json();
    db.prepare('UPDATE orders SET razorpay_order_id = ?, payment_method = ? WHERE id = ?').run(
      rzpOrder.id,
      'razorpay',
      order.id
    );

    return {
      provider: 'razorpay',
      orderCode: order.order_code,
      amountInr: order.amount_inr,
      razorpay: {
        keyId: config.payment.razorpayKeyId,
        orderId: rzpOrder.id,
        amountPaise: rzpOrder.amount,
        currency: 'INR',
        name: settings.site_name || 'Diploma with Avii',
        description: material.title,
      },
    };
  }

  // Default active mode: Direct UPI (Zero commission, manual admin verification)
  const upiId = settings.upi_id || config.payment.defaultUpiId;
  const payeeName = settings.upi_payee_name || config.payment.defaultUpiPayeeName;
  const upiUri = buildUpiIntentUri({
    upiId,
    payeeName,
    amountInr: order.amount_inr,
    orderCode: order.order_code,
    note: `${material.subject_code || 'BTEUP'} ${order.order_code}`,
  });

  const qrDataUrl = await QRCode.toDataURL(upiUri, {
    width: 280,
    margin: 2,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  return {
    provider: 'direct_upi',
    orderCode: order.order_code,
    amountInr: order.amount_inr,
    upi: {
      upiId,
      payeeName,
      upiUri,
      qrDataUrl,
      whatsappNumber: settings.whatsapp_number || config.payment.defaultWhatsapp,
    },
  };
}

function verifyRazorpaySignature({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  if (!config.payment.razorpayKeySecret) {
    throw new Error('RAZORPAY_KEY_SECRET is not configured.');
  }
  const expected = crypto
    .createHmac('sha256', config.payment.razorpayKeySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  return expected === razorpaySignature;
}

module.exports = {
  generateOrderCode,
  buildUpiIntentUri,
  createCheckoutSession,
  verifyRazorpaySignature,
};
