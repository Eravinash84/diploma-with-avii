# Diploma with Avii — BTEUP Polytechnic PYQs, Notes & Monetization Portal

Full-stack web application built for **BTEUP (UP Polytechnic)** students with:
- **Public Student Portal**: Branch & Semester filtering, instant search, free PYQ downloads, free watermarked sample preview for paid notes, and built-in PDF viewer.
- **Direct UPI Checkout (Zero Commission)**: Generates dynamic UPI QR codes & mobile deep links (`upi://pay?...`). Students submit their 12-digit UTR & optional screenshot, and Admin approves to unlock the PDF.
- **Razorpay Upgrade Ready**: Switch from `direct_upi` to `razorpay` anytime without rewriting the database or frontend checkout UI.
- **Admin Control Center**: Upload new PDFs, edit details/prices, replace PDFs, delete materials, verify student UPI payments, and configure UPI ID, notice banner, and Google AdSense slots.
- **App-Ready Architecture (PWA + Capacitor / Mobile API)**: Decoupled `/api/v1/...` REST API + installable Progressive Web App (`manifest.json` + service worker), ready to wrap into an Android APK with Capacitor later.

---

## 1. Quick Start (Local Development)

```bash
# 1. Install dependencies (if not already installed)
npm install
npm --prefix client install

# 2. Build frontend & start unified server on http://localhost:5000
npm run build
npm start
```

Or run backend + Vite dev server separately with hot reload:
```bash
# Terminal 1 (Backend API on port 5000)
npm run dev:server

# Terminal 2 (React Frontend on port 5173)
npm run dev:client
```

### Default Local Demo Logins
- **Admin**: `admin@bteuphub.in` / `Admin@123` *(Change password & `.env` before hosting live!)*
- **Student**: `student@bteuphub.in` / `Student@123`

---

## 2. UPI ID & Payee Configuration (Already Pre-configured)
Default Direct UPI settings are pre-filled as:
- **UPI ID:** `avinash439@ptaxis`
- **Payee Name:** `Avinash Kumar`

To change these anytime:
1. Login as **Admin** and open **Admin Panel -> UPI, Razorpay & AdSense Settings**.
2. Update **Your UPI ID**, **Payee Name**, or **WhatsApp Number** and click **Save All Settings**.
3. Whenever a student clicks **Unlock ₹XX**, the website automatically generates an amount-locked QR code and UPI app link that sends money directly to your bank account via UPI!

---

## 3. How to Upgrade from Direct UPI to Razorpay Later
1. Create a Razorpay account and complete KYC (requires PAN, bank account, Privacy/Terms/Refund pages — already included in this project!).
2. Copy `.env.example` to `.env` and add your keys:
   ```env
   RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
   RAZORPAY_KEY_SECRET=your_secret_here
   ```
3. Restart the server (`npm start`).
4. In **Admin Panel -> Settings**, change **Active Payment Mode** from `Direct UPI` to `Razorpay Auto` and click **Save All Settings**.
5. Students will now get instant automatic Razorpay checkout & auto-unlock without manual UTR verification!

---

## 4. How to Enable Google AdSense
1. Deploy your site on a custom domain (e.g., `bteupstudyhub.in`) with genuine PYQs & original notes.
2. Apply for Google AdSense and get your Publisher ID (`ca-pub-...`) and Banner Ad Slot ID.
3. In **Admin Panel -> Settings**, enable **Enable Ads**, paste both IDs, and save.

---

## 5. Android App (Capacitor Project Already Configured!)
A complete Capacitor Android project is already generated inside `client/android/` with:
- App Name: **Diploma with Avii**
- Package ID: `in.diplomawithavii.app`
- Custom App Icon & Splash Screen generated from `client/public/logo.jpg`
- Native UPI (`upi://`) & PDF download support configured in `AndroidManifest.xml` and `MainActivity.java`

### How to Build the `.apk` File (Live Auto-Update Mode):
The Android app is configured to load your live hosted website directly (`server.url` via `client/scripts/configure-capacitor.mjs`), with a branded offline fallback screen (`client/public/offline.html`). That means once installed, **content and UI updates on Render appear automatically in the app without re-downloading the APK!**

First, deploy your app on Render (or any HTTPS host) to get your live URL (e.g., `https://diploma-with-avii.onrender.com`).

#### Option A: Cloud Build via GitHub Actions (No Android Studio Needed!)
1. Push this repository to GitHub.
2. Open the **Actions** tab → **Build Android APK (Diploma with Avii)** → **Run workflow** (enter your live Render URL in `live_app_url`).
3. Download `diploma-with-avii-debug-apk` directly from the workflow artifacts!

#### Option B: Local Build via Android Studio
1. Install **Android Studio** (includes Android SDK).
2. Run:
   ```bash
   cd client
   npm run cap:sync
   npm run cap:open
   ```
3. In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)** (or **Generate Signed App Bundle** for Google Play Store).
