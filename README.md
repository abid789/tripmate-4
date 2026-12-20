# TRIPMATE 4 — Premium Real-Time Group Travel Planner & Expense Management PWA

A mobile-first, real-time group travel planner and equal expense splitting Progressive Web App built for **Abid**, **Fardin**, **Neha**, and **Mimma**.

## Key Features (12-Feature Premium Upgrade + Guided Expense Journey)
- **Live URL:** https://abid789.github.io/tripmate-4/ (GitHub Pages HTTPS + Installable PWA with aggressive auto-update on app open/foreground)
- **Full Bangla UI & Typography**: Natural Bangla labels (`src/lib/i18nBn.ts`) with `Hind Siliguri` & `Noto Sans Bengali` fonts while preserving canonical IDs.
- **Exact Integer-Poisha Financial Engine** (`src/lib/finance.ts`): All shared expenses split ÷4 deterministically with zero rounding drift (checksum always `৳0`), plus live side-by-side refund/due previews.
- **Strict Separation of Planned vs Actual**: All 13 initial tour expenses totaling **৳34,500** (**৳8,625/person**) are seeded as `planned`. Incomplete/unverified contributions never produce premature settlements.
- **Cloud Real-Time Sync (Supabase Free Tier)** (`src/services/supabaseRepo.ts`): Primary live backend (`tm4_trips`, `tm4_entities`, RLS + `tm4_join_trip_with_code` RPC + Realtime WebSocket sync + IndexedDB offline queue). Legacy Firebase files (`firestoreRepo.ts`, `firestore.rules`) remain for reference.
- **All 12 Upgraded Features**:
  1. **Smart Expense Checklist** (6 states: Not Started, Waiting, Partially Submitted, All Submitted, Needs Verification, Completed)
  2. **Animated Expense Breakdown** (`ExpenseBreakdownAnimator.tsx` — 6 steps, animated counters/bars, reduced-motion safe)
  3. **Who's Next Indicator** (tracks missing contributions + elapsed time + in-app reminder notifications)
  4. **2-Party Payment Confirmation System** (Suggested → Awaiting Payment → Payment Reported → Awaiting Confirmation → Completed / Disputed + immutable audit log)
  5. **Smart Settlement Engine** (minimum-transfer greedy matching, integer poisha, checksum `৳0`)
  6. **Live Activity Feed** (6 filters: All, Expenses, Contributions, Settlements, Itinerary, Group Updates)
  7. **Receipt Scanner & Attachments** (`ReceiptAttachmentPanel.tsx` — compressed photo/PDF ≤550 KB, lazy client-side `tesseract.js` OCR with manual verification before saving)
  8. **Smart Travel Timeline** (animated Day 1–5 itinerary with `বর্তমান যাত্রার ধাপ` indicator, Merinja Valley, Beach Valley ৳6,800 package, Hotel Regal Park ৳5,500 w/ ৳0 buffet breakfast & 12:00 PM checkout, Day 5 ৳1,000 group reserved auto)
  9. **Group Voting & Polls** (`PollsPage.tsx` — 1 vote/member, live bars, expense approval polls kept separate from payments)
  10. **Live Weather Forecast** (`WeatherPage.tsx` — free Open-Meteo API, no key required, real data for Merinja Valley, Cox's Bazar, Inani Beach, Patuartek Beach)
  11. **Shared Trip Gallery** (Day 1–5 tabs, lazy loading, compressed images & short videos ≤1.2 MB, emoji reactions, delete permissions)
  12. **Opt-In Friend Location Sharing** (`MapPage.tsx` — Leaflet/OpenStreetMap live markers, Pause/Stop Immediately deletes live row, zero location history retained)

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
