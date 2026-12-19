# TRIPMATE 4 — Premium Real-Time Group Travel Planner & Expense Management PWA

A mobile-first, real-time group travel planner and equal expense splitting Progressive Web App built for **Abid**, **Fardin**, **Neha**, and **Mimma**.

## Key Features
- **Exact Integer-Poisha Financial Engine** (`src/lib/finance.ts`): All shared expenses split ÷4 deterministically with zero rounding drift (checksum always `৳0`).
- **Strict Separation of Planned vs Actual**: All 13 initial tour expenses totaling **৳34,500** (**৳8,625/person**) are seeded as `planned` with zero paid contributions until confirmed.
- **Automatic Minimum-Transfer Settlement**: Greedy max-creditor/max-debtor matching produces at most 3 transfers. Settlement transfers are never added to shared expense totals.
- **Real-Time Sync Architecture**:
  - **Cloud Live Mode** (`src/services/firestoreRepo.ts`): Firebase Spark Plan (Auth + Cloud Firestore `onSnapshot` listeners + offline `persistentLocalCache` + `operationId` idempotency + hardened `firestore.rules`).
  - **Local Multi-Tab Mode** (`src/services/localDb.ts`): IndexedDB primary storage (never `localStorage`) with `BroadcastChannel` live sync across 4 browser tabs when Firebase `.env` keys are not yet configured.
- **Interactive Leaflet + OpenStreetMap Route Map**: 8 stops (Dhaka → Merinja Valley → Beach Valley Resort → Hotel Regal Park → Marine Drive → Inani Beach → Patuartek Beach → Return to Cox's Bazar City) with verified/approximate badges and editable custom pins.
- **Animated 21st–25th Itinerary**: Configurable month/year, authentic destination photos, Day 3 all-inclusive package notice, Day 5 ৳0 buffet breakfast, 12:00 PM checkout, reserved auto round trip (৳1,000 group total), and sleeper bus return.
- **Offline-First Installable PWA**: Service worker app shell caching via `vite-plugin-pwa`, offline expense queue with retry, and Android/iPhone install instructions.
- **Reports & Extras**: Recharts analytics, CSV & PDF exports, real-time activity feed, shared notes, packing checklist, photo gallery, and financial audit log.

## Project Structure
```text
├── public/
│   ├── icons/              # PWA app icons (SVG & maskable)
│   └── images/             # 4 authentic tour destination photos
├── src/
│   ├── components/         # AppShell, ExpenseModal, Avatar, Badge, ToastContainer
│   ├── data/seedData.ts    # Exact 13 planned items (৳34,500), itinerary, map stops, photos
│   ├── lib/                # finance.ts, finance.test.ts, format.ts, export.ts
│   ├── pages/              # All 14 application pages
│   ├── services/           # firebase.ts, firestoreRepo.ts, localDb.ts
│   ├── store/              # TripContext.tsx (state, sync, offline queue)
│   └── types/              # tripmate.ts
├── firestore.rules         # Production-grade Cloud Firestore Security Rules
├── firebase.json           # Firestore + Hosting + Auth configuration
├── .env.example            # Environment variable template
└── vite.config.ts          # Vite + Tailwind v4 + PWA + Vitest config
```

## Local Development
```bash
npm install
npm run dev
```

## Automated Tests & Production Build
```bash
npm test
npm run typecheck
npm run build
```

## Firebase Spark (Free Tier) Setup
1. Create a free project on the Firebase Spark Plan at https://console.firebase.google.com/.
2. Enable **Authentication** (Email/Password and/or Google Sign-In) and **Cloud Firestore**.
3. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. Deploy Security Rules:
   ```bash
   npx firebase-tools login
   npx firebase-tools use --add <YOUR_PROJECT_ID>
   npx firebase-tools deploy --only firestore:rules
   ```
5. Deploy free HTTPS Hosting (required for PWA install & Service Worker):
   ```bash
   npm run build
   npx firebase-tools deploy --only hosting
   ```

## PWA Installation
- **Android (Chrome/Edge)**: Menu (⋮) → *Install app* / *Add to Home screen*.
- **iPhone (Safari)**: Share button (□↑) → *Add to Home Screen*.

## Known Limitations
- Without Firebase credentials in `.env`, the app runs in **Local Multi-Tab Mode** using IndexedDB + `BroadcastChannel` (live across tabs on one device, not across separate phones).
- `firestore.rules` includes invite-code lookup for self-joining; for high-scale public apps, replace direct `/invites/{code}` lookup with a rate-limited Cloud Function + App Check.
- Photo uploads in gallery are compressed client-side to lightweight JPEG data URLs to stay within free-tier Firestore limits without requiring Firebase Storage billing.
