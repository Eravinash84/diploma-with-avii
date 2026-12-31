const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const ROOT_DIR = path.resolve(__dirname, '../..');
const DATA_DIR = process.env.BTEUP_DATA_DIR
  ? path.resolve(process.env.BTEUP_DATA_DIR)
  : path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = process.env.BTEUP_UPLOADS_DIR
  ? path.resolve(process.env.BTEUP_UPLOADS_DIR)
  : path.join(ROOT_DIR, 'uploads');

module.exports = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'bteup_study_hub_dev_secret_change_in_prod_2026',
  jwtExpiresIn: '30d',
  rootDir: ROOT_DIR,
  dataDir: DATA_DIR,
  dbPath: path.join(DATA_DIR, 'bteup.db'),
  uploadsDir: UPLOADS_DIR,
  materialsDir: path.join(UPLOADS_DIR, 'materials'),
  previewsDir: path.join(UPLOADS_DIR, 'previews'),
  screenshotsDir: path.join(UPLOADS_DIR, 'screenshots'),
  clientDistDir: path.join(ROOT_DIR, 'client', 'dist'),
  defaultAdmin: {
    name: process.env.ADMIN_NAME || 'Avinash Kumar',
    email: process.env.ADMIN_EMAIL || 'admin@bteuphub.in',
    password: process.env.ADMIN_PASSWORD || 'Admin@123',
  },
  payment: {
    provider: process.env.PAYMENT_PROVIDER || 'direct_upi',
    defaultUpiId: process.env.DEFAULT_UPI_ID || 'avinash439@ptaxis',
    defaultUpiPayeeName: process.env.DEFAULT_UPI_PAYEE_NAME || 'Avinash Kumar',
    defaultWhatsapp: process.env.DEFAULT_WHATSAPP || '919999999999',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
};
