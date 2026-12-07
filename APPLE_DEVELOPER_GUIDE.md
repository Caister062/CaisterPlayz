# CaisterPlayz: Drop Atlas — Apple Developer & App Store Ship Guide

CaisterPlayz is built as a native iOS/iPadOS (and Web preview) app with **Expo + EAS Build** plus a **100% real-data Node.js + SQLite + WebSocket backend**. You can build signed iOS `.ipa` files and submit directly to **TestFlight** and the **Apple App Store** straight from Windows using EAS cloud macOS builders (no Mac required!).

---

## What Is Already Pre-Configured for Apple Developer

- **Bundle Identifier**: `com.caisterplayz.dropatlas` in `mobile/app.json` (change to your own reverse-domain ID if preferred).
- **App Store 1024×1024 Opaque Icon**: 24-bit RGB PNG with zero alpha transparency (`mobile/assets/icon.png`).
- **Native Sign in with Apple** (`expo-apple-authentication` + `ios.usesAppleSignIn: true` + real cryptographic RS256 verification against Apple's live JWKS `https://appleid.apple.com/auth/keys` in `backend/src/auth.js`).
- **App Store Guideline 1.2 (UGC Safety)**: Built-in real SQLite **Report Beacon** and **Block User** endpoints & UI controls.
- **App Store Guideline 5.1.1(v) (Account Deletion)**: Built-in real **Delete Account** button in Command Deck (`DELETE /api/auth/account`).
- **Export Compliance**: `ITSAppUsesNonExemptEncryption: false` configured in `Info.plist`.
- **Roblox Deep Linking**: `LSApplicationQueriesSchemes: ["roblox"]` configured in `Info.plist` so tapping **Launch Live in Roblox** opens the native Roblox iOS app directly.

---

## Step 1: Run Locally Right Now (Windows + iPhone)

### 1. Start the Real-Data Backend
```powershell
cd caisterplayz\backend
npm start
```
The backend runs on `http://localhost:4100` with live SQLite persistence (`backend/data/caisterplayz.db`) and live Fortnite & Roblox APIs.

### 2. Preview on Web or Your iPhone (Expo Go)
```powershell
cd caisterplayz\mobile
npm run web
# OR scan the QR code with Expo Go on your iPhone:
npx expo start
```
> **Testing on a physical iPhone on Wi-Fi**: Open the **Command** tab inside the app and set **Backend Server URL** to `http://<YOUR_PC_LAN_IP>:4100` (for example `http://192.168.1.50:4100`).

---

## Step 2: Deploy the Backend for TestFlight / App Store

Before shipping to external iPhones via TestFlight or the App Store, host `caisterplayz/backend` on any Node 22/24 HTTPS host (Railway, Render, Fly.io, DigitalOcean, etc.):

1. Set environment variable `PORT=4100` (or your host's default) and `APPLE_BUNDLE_ID=com.caisterplayz.dropatlas`.
2. Mount persistent storage on `/app/data` and `/app/uploads` so SQLite beacons and uploaded photos persist across deploys.
3. Update `EXPO_PUBLIC_API_URL` in `mobile/eas.json` to your live `https://...` backend URL.

---

## Step 3: Build & Upload to Apple Developer / TestFlight from Windows

You only need an active **Apple Developer Program** account (`developer.apple.com`) and a free **Expo** account (`expo.dev`).

```powershell
# 1. Install EAS CLI globally
npm install -g eas-cli

# 2. Log in to Expo
eas login

# 3. Link project inside mobile/
cd caisterplayz\mobile
eas init

# 4. Build a signed iOS .ipa for TestFlight & App Store (runs on Apple Silicon cloud Macs)
eas build --platform ios --profile production
```
EAS CLI will interactively sign in to your **Apple Developer** account, automatically register `com.caisterplayz.dropatlas`, enable the **Sign in with Apple** capability on Apple's portal, generate your Distribution Certificate & Provisioning Profile, and compile a real signed `.ipa`.

### Submit Straight to TestFlight / App Store Connect
```powershell
eas submit --platform ios --profile production
```
Within ~5–10 minutes, **CaisterPlayz** appears in **App Store Connect → TestFlight** ready to install on your iPhone/iPad and submit for App Store Review!
