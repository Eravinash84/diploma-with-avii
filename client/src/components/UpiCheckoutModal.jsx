import React, { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Check,
  Smartphone,
  Upload,
  Loader2,
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function UpiCheckoutModal({ material, onClose, onSuccess }) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState(null);
  const [copied, setCopied] = useState(false);
  const [utr, setUtr] = useState('');
  const [screenshot, setScreenshot] = useState(null);
  const [submittedMsg, setSubmittedMsg] = useState('');

  useEffect(() => {
    if (!material) return;
    let active = true;
    setLoading(true);
    setError('');
    setSubmittedMsg('');
    setUtr('');
    setScreenshot(null);

    api
      .checkoutMaterial(material.id)
      .then((data) => {
        if (!active) return;
        if (data.alreadyUnlocked) {
          onSuccess?.();
          onClose();
          return;
        }
        setSession(data);
        if (data.order?.utr_number) {
          setUtr(data.order.utr_number);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [material, onClose, onSuccess]);

  if (!material) return null;

  const copyUpiId = async () => {
    const upiId = session?.checkout?.upi?.upiId;
    if (!upiId) return;
    await navigator.clipboard.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDirectUpiSubmit = async (e) => {
    e.preventDefault();
    if (!session?.order?.id) return;
    setError('');
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('utr_number', utr.trim());
      if (screenshot) {
        formData.append('screenshot', screenshot);
      }
      const res = await api.submitUpiPayment(session.order.id, formData);
      setSubmittedMsg(res.message);
      onSuccess?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRazorpayPay = async () => {
    const rzpConfig = session?.checkout?.razorpay;
    if (!rzpConfig) return;
    setSubmitting(true);
    setError('');
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      setError('Could not load Razorpay checkout. Check your internet connection.');
      setSubmitting(false);
      return;
    }

    const rzp = new window.Razorpay({
      key: rzpConfig.keyId,
      amount: rzpConfig.amountPaise,
      currency: rzpConfig.currency,
      name: rzpConfig.name,
      description: rzpConfig.description,
      order_id: rzpConfig.orderId,
      handler: async (response) => {
        try {
          await api.verifyRazorpay(session.order.id, response);
          setSubmittedMsg('Payment verified automatically! Your PDF is now unlocked.');
          onSuccess?.();
        } catch (err) {
          setError(err.message);
        } finally {
          setSubmitting(false);
        }
      },
      modal: {
        ondismiss: () => setSubmitting(false),
      },
    });
    rzp.open();
  };

  const upi = session?.checkout?.upi;
  const provider = session?.checkout?.provider;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 pr-8">
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-900">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure Checkout
          </span>
          <h3 className="mt-1.5 text-lg font-extrabold text-slate-900">{material.title}</h3>
          <p className="text-xs text-slate-500">
            {material.branch} • Sem {material.semester} • Amount to pay:{' '}
            <strong className="text-sm text-emerald-700">₹{material.price_inr}</strong>
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-blue-900" />
            <p className="mt-2 text-xs font-medium">Preparing UPI QR & Order...</p>
          </div>
        ) : submittedMsg ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h4 className="mt-2 text-base font-bold text-emerald-950">Request Submitted!</h4>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800">{submittedMsg}</p>
            <div className="mt-3 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-700">
              Order ID: <span className="font-mono">{session?.order?.order_code}</span>
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {upi?.whatsappNumber && (
                <a
                  href={`https://wa.me/${upi.whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
                    `Hi Admin, maine ${material.title} ke liye ₹${material.price_inr} pay kiya hai. Order ID: ${session?.order?.order_code}, UTR: ${utr}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Fast Verify on WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            {provider === 'razorpay' ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Instant Payment via Razorpay (UPI, Cards, NetBanking)
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Payment verify hote hi PDF turant unlock ho jayega.
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleRazorpayPay}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  Pay ₹{material.price_inr} Now
                </button>
              </div>
            ) : (
              upi && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
                    <div className="flex flex-col items-center gap-4 sm:flex-row">
                      <img
                        src={upi.qrDataUrl}
                        alt="UPI QR Code"
                        className="h-40 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm"
                      />
                      <div className="flex-1 text-center sm:text-left">
                        <div className="text-xs font-bold uppercase tracking-wide text-blue-900">
                          Step 1: Pay ₹{material.price_inr} via any UPI App
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          QR scan karein (Paytm, PhonePe, GPay, BHIM) ya neeche button dabaye:
                        </p>
                        <div className="mt-1.5 text-xs font-bold text-slate-800">
                          Pay to: <span className="text-blue-900">{upi.payeeName}</span>
                        </div>

                        <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 sm:justify-between">
                          <span className="truncate font-mono text-xs font-semibold text-slate-800">
                            {upi.upiId}
                          </span>
                          <button
                            type="button"
                            onClick={copyUpiId}
                            className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                          >
                            {copied ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy
                              </>
                            )}
                          </button>
                        </div>

                        <a
                          href={upi.upiUri}
                          className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-900 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800"
                        >
                          <Smartphone className="h-4 w-4" />
                          Open UPI App (Pay ₹{material.price_inr})
                        </a>
                      </div>
                    </div>
                  </div>

                  <form
                    onSubmit={handleDirectUpiSubmit}
                    className="space-y-3 rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="text-xs font-bold uppercase tracking-wide text-slate-800">
                      Step 2: Submit UTR / Transaction Reference Number
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        12-Digit UTR / UPI Ref ID *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={8}
                        placeholder="e.g. 436512349876"
                        value={utr}
                        onChange={(e) => setUtr(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm uppercase outline-none focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Payment Screenshot (Optional)
                      </label>
                      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-600 hover:border-blue-500 hover:bg-blue-50/40">
                        <Upload className="h-4 w-4 text-slate-500" />
                        <span className="truncate">
                          {screenshot ? screenshot.name : 'Attach UPI Payment Screenshot'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => setScreenshot(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      Submit Payment for Unlock
                    </button>
                  </form>
                </div>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}
