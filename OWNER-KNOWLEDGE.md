# Knowledge Base — KEDIRECTORY OWNER DASHBOARD V2.4 (CURRENT STATE)

PROJECT OVERVIEW
A dedicated web app for Kenyan Business Owners to claim their listings on Kedirectory, view their page, manage customer bookings and SMS credits, edit their presence, set up direct manual payment details, and configure booking rules and visual catalogs.
Deployed to `https://owners.kedirectory.co.ke` (Firebase Hosting target: `owner-dashboard-d723e`). Connects to Firebase project `directory-engine-7a41f`.

STACK
Vanilla HTML/CSS/JS + Firebase JS SDK v9.23.0 compat (Auth, Firestore, Functions) + Firebase Hosting. (Admin repo uses v10.12.0.)

LIVE DOMAIN & TARGETS
- Primary Domain: `owners.kedirectory.co.ke`
- Fallback URL: `owner-dashboard-d723e.web.app`
- Hosting Config (`firebase.json`): HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`) + `no-cache, no-store, must-revalidate` on `.js`/`.css`.

AUTHENTICATION & ACCOUNT RECOVERY (V2.3)
Firebase Auth (Email/Password + Forgot Password + Magic Link). Registration is open to anyone, but owners cannot view or edit business management tools until they claim a listing and Admin approves it.
Hardened Login & Registration (`index.html`):
- **Three Modes (`signin` | `signup` | `reset`):**
  - **Sign In:** Email + Password with Show/Hide toggle, `Forgot password?` link, and unified anti-enumeration error messaging (`"Incorrect email or password..."` regardless of `user-not-found` vs `wrong-password`).
  - **Sign Up:** Email + Password (minimum 8 characters enforced) + **Confirm Password** (type password twice) with Show/Hide toggles on both inputs and non-enumerating registration feedback.
  - **Forgot Password Recovery:** Uses `auth.sendPasswordResetEmail(email)` with strict anti-enumeration UX (returns the exact same neutral confirmation for valid emails and `auth/user-not-found`, while still handling `auth/invalid-email` and `auth/too-many-requests`).
- **Magic Link (`sendSignInLinkToEmail` + `isSignInWithEmailLink`):** Uses `window.location.origin + '/index.html'` as the `continueUrl` so `localStorage.emailForSignIn` stays on the same origin (`owners.kedirectory.co.ke` or `owner-dashboard-d723e.web.app`).
- **Safe Relative `?redirect=` Handling (`getSafeRedirectTarget`):** Preserves internal redirects (such as from `claim.html?dir=...&id=...`) using a strict relative-path allowlist (`claim.html`, `dashboard.html`, `edit-listing.html`, `booking-setup.html`, `how-it-works.html`), blocking external/open-redirect URLs.

ECOSYSTEM BRANDING (V1.9.2 / V2.2)
All Owner Dashboard pages (`index.html`, `claim.html`, `dashboard.html`, `edit-listing.html`, `booking-setup.html`, `how-it-works.html`) share the unified Kedirectory visual identity matching `kedirectory.co.ke`:
- `KE` SVG favicon and white header with blue `KE` badge (`#0066cc`) + `Directory Owners` branding.
- Shared CSS design tokens (`--primary: #0f172a`, `--accent: #0066cc`, `--booking: #ea580c`, `--bg: #f8fafc`, `--border: #e2e8f0`, `--radius: 12px`, `--shadow`).
- Identical dark navy (`#0f172a`) footer across every page featuring the Kedirectory Helpline (`0741 986 556`), copyright, and links to Public Site, About, Privacy, and Owner Guide (`how-it-works.html`).

THE CLAIM WORKFLOW
1. Public Site: Owner sees their business on `kedirectory.co.ke` and clicks "Claim this business".
2. Redirect: Sent to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}` (if logged out, `claim.html` redirects to `index.html?redirect=...` and returns after sign-in).
3. Submission (`claim.html`): Reads `directories/{dirId}`, checks if already owned or already has a `pending` claim in `claims` (`where('ownerUid', '==', user.uid)`), displays reassurance badges, and creates a `claims` document with exact 7-key schema (`directoryId`, `listingId`, `listingName`, `ownerUid`, `ownerEmail`, `status: 'pending'`, `createdAt`) enforced by `firestore.rules`. After submission, shows a 3-step **"What happens next?"** guide + **Go to My Dashboard →** CTA.
4. Admin Approval: Admin approves via `adminApproveClaim` Cloud Function, which writes `ownerUid`, `verified: true`, 14-day trial (`trialStartedAt`, `trialEndsAt`), `actionsLocked: null`, and `aiUpdateCount: 0`.

OWNER DASHBOARD PAGES (V2.2 / V2.4)
- `index.html` — Hardened Login / Registration / Forgot Password / Magic Link / Safe `?redirect=`.
- `claim.html` — Claim submission with duplicate check & 3-step next-steps guide.
- `dashboard.html` — Command Center reading `directories`, owner's `claims`, `paymentRequests`, `wallets/{ownerUid}`, `walletTransactions`, `walletTopUpRequests`, and `bookings`:
  - Live Standing Banner + Zero-Wallet Booking Alert Banner.
  - Dark **SMS Wallet Strip** (`SMS Wallet Balance`, `Est. SMS Alerts Left`, `SMS Sent This Month`, `+ Top Up Wallet`, `Statement →`) with note that listing page & AI Chat remain 100% free.
  - 3 Tabs:
    1. **My Businesses:** Cover thumbnail, `Bookings ON/OFF` & item count badges, dynamic **4-Step Setup Progress Checklist** with progress bar and deep-links (`&step=1..4` / `booking-setup.html`), smart `Continue Setup` CTA, `📅 Booking Page`, `🌐 View Live Page ↗`, Standing/Draft/Payment badges, and **Pay Now / Renew** modal (`submitPaymentRequest`).
    2. **Customer Bookings:** Live pending counter badge, filter pills, customer-selected items & `Est. Total KES`, payment choice & M-Pesa ref badges, `Rules Accepted` indicator, dynamic niche answers, tap-to-call, `[Confirm]`, `[Decline]`, `[Mark Completed]` (`ownerRespondBooking`), free `[WhatsApp Customer]` fallback, and low-wallet modal.
    3. **SMS Wallet & Statement:** Pending top-up badges + M-Pesa-style usage statement ledger + **Top Up SMS Wallet** modal (`submitWalletTopUp` via M-Pesa `0741 986 556`, Steve Macharia).
- `edit-listing.html` — 5-Step Guided Business Editor (`?step=1..5` deep links, clickable step tabs, `← Back` / `Next →`, quick `💾 Save Now`, `novalidate` + JS validation across hidden steps):
  - **Step 1: Contacts & Hours** — Business Name, Phone, WhatsApp, Operating Hours, Email, Website, Facebook/Instagram/X links.
  - **Step 2: Story & Info** — Short Business Summary + **Your Business Story** (`#bizOwnerStory`) with writing prompts.
  - **Step 3: Location & Details** — Written Directions, Google Maps Pin (`Lat/Lng` + map test), and **Specific Details for {Niche}** (`nicheFields/{nicheSlug}`, price & toggle fields excluded).
  - **Step 4: Photos** — Main Business Cover Photo (updates live immediately even when locked) and Categorized Photo Gallery with AI dynamic category chips (`getNicheGalleryCategories`). All uploads go through `uploadGalleryPhotoToImages` (never direct Storage).
  - **Step 5: Review & Save** — Live 5-item Review Checklist with `Edit` jump buttons, Read-Only Live AI Preview, Online Bookings toggle (`toggleListingBookings`) + shortcut to `booking-setup.html`, and final Save (Typo Check `sanitizeOwnerInput` → `runOwnerUpdatePipeline`).
- `booking-setup.html` — 4-Step Custom Booking Page Builder (`saveListingBookingItems` + `toggleListingBookings` pinned at top):
  - **Step 1: Menu & Prices** — Welcome Note (`bookingPageIntro`), AI Niche Starter (`bookingCatalogTemplate` 1-tap categories & sample items), Add/Edit bookable item form (`bookingItems`, KES price, unit, availability, 0–3 WebP photos via `uploadGalleryPhotoToImages`), and configured items list.
  - **Step 2: Direct Payments** — Optional payment preferences (`acceptsPayOnArrival`, `acceptsPayAfterConfirm`, `acceptsPayBefore`) + Till, Paybill & Account, M-Pesa Phone, Account Name, Payment Note (zero Kedirectory commission; customer never forced to pay upfront).
  - **Step 3: Booking Rules** — Advance notice, service mode, cancellation policy, AI rule suggestion chips, and up to 12 custom rules (`bookingRulesConfig`).
  - **Step 4: Preview & Finish** — Real-time Live Customer Preview showing items, photos, payment details, rules, and AI booking questions.
- `how-it-works.html` — Explains 14-day free trial, what locks vs stays live, SEO & AI value, M-Pesa payment (`0741 986 556`), and official support contact details (`0741 986 556` & `info@kedirectory.co.ke`).

NICHE FIELD SOURCE (V1.6)
`edit-listing.html` and `booking-setup.html` read niche-specific fields (`fields`, `bookingFormFields`, `bookingCatalogTemplate`) purely from Firestore `nicheFields/{nicheSlug}`.

STANDING, PAYMENT & DRAFT FLOW (V1.7 — Phase A)
Standing check (`getOwnerStandingDetails` / `getListingStanding`, matching Engine & Backend):
- `actionsLocked === true` → Locked.
- `actionsLocked === false` → Unlocked unless `actionsUnlockedUntil` has expired (1 year after payment approval).
- `actionsLocked == null` → Trial date decides (`trialEndsAt` expired → Locked; otherwise active 14-day trial).
Pay Now / Early Payment: Available on ALL claimed listings via M-Pesa `0741 986 556` (Steve Macharia).

BOOKINGS & SHARED SMS WALLET FLOW (V2.1 — Phase E+)
- **One Shared Wallet Per Owner (`wallets/{ownerUid}`):** Covers all claimed listings (`smsPriceKES` default `1.00`; AI Chat remains 100% free). Manual M-Pesa top-up (`submitWalletTopUp`).
- **Managing Bookings (`dashboard.html`):** Owner receives instant SMS from `TALK-SASA` on new bookings (1 SMS deducted). Owner reviews customer's selected items, payment preference, M-Pesa code (if paid early), and `Rules Accepted` check, then clicks **`[Confirm]`** or **`[Decline]`** (`ownerRespondBooking`), sending an SMS to the customer (1 SMS deducted). Low-wallet modal offers top-up, free WhatsApp confirmation, or no-SMS update.

GALLERY & MAIN PHOTO (V1.8 — Phase B)
All photo uploads go through `uploadGalleryPhotoToImages` Cloud Function to the second Firebase project (`kedirectory-images.firebasestorage.app`, `1400px` WebP, 8 MB limit, AI alt text). Owner Dashboard does NOT load `firebase-storage` and does NOT write to the main Storage bucket.
- Main Business Photo (Cover): Instant preview, applies **live** immediately even when locked (`runOwnerUpdatePipeline`).
- Categorized Photo Gallery: AI category chips, multi-select upload per category, editable alt text. When locked, saves into `listing.draft.gallery`.

OWNER STORY — E-E-A-T AUTOMATIC AI CHAIN (V1.9 — Phase C)
`edit-listing.html` provides **"Your Business Story"** (`#bizOwnerStory`) inside Step 2. When saved, `applyOwnerUpdateAndAI` automatically runs **Step 0 (`cleanOwnerStoryWithAI`)** first, then chains **Summary → FAQs → Blog** (up to 5/month quota). `ownerStory` feeds AI content and Chat Assistant behind the scenes and is never printed raw.

THE OWNER EDIT PIPELINE & DATA BOUNDARIES (V1.9.1 / V2.3)
When an owner clicks Save in `edit-listing.html`:
Typo Check (`sanitizeOwnerInput`) → Smart AI Orchestrator (`runOwnerUpdatePipeline`) enforces strict server-side field allowlist (`sanitizeOwnerUpdatePayload`) and handles Draft Mode vs Live Path.
Booking catalog items (`bookingItems`), welcome intro, direct payment setup (`bookingPaymentConfig`), and rules (`bookingRulesConfig`) save via `saveListingBookingItems`.
Strict Mutation Boundary (Verified V2.3):
- Owner Dashboard writes **ZERO** direct changes to `directories`, `businesses`, `wallets`, `walletTransactions`, `bookings`, `paymentRequests`, `walletTopUpRequests`, or Firebase Storage.
- The ONLY direct Firestore write from Owner Dashboard is `claim.html` creating a `claims` doc, which `firestore.rules` strictly locks to `ownerUid == request.auth.uid`, `status == 'pending'`, exact 7-key schema, email match, and string size caps.

OWNER CAN EDIT
Business Name, Bookings Toggle, Booking Catalog (items, prices, 0–3 photos), Direct Payment Details, Booking Rules & Conditions, Main Business Photo (Cover), Phone, WhatsApp, Email, Website, Social Links, Short Description, Written Directions, Hours, Owner Story, Niche-Specific Details, Coordinates, and Categorized Photo Gallery.

OWNER CANNOT EDIT
AI Summary, FAQs, Blog Article, AI Booking Form Fields (`nicheFields/{nicheSlug}.bookingFormFields`), customer name/phone on bookings, wallet balance/ledger (`wallets`, `walletTransactions`), directory location, URL slug, `verified`, `ownerUid`, `coOwnerUids`, `actionsLocked`, `actionsUnlockedUntil`, `trialEndsAt`, `annualPriceKES`, `directoryPosition`, `aiUpdateCount`, `paymentHistory`.

LOCATION CLARITY (V1.4)
All AI content prompts carry the rule: "If the location name is 'Hindi', it refers to the town of Hindi in Lamu County, Kenya. ALWAYS write in English."

AI QUOTA TRACKING
5 AI runs/month per listing (resets 1st of next month). Gallery, Main Photo, Booking catalog items, payments, and rules updates do NOT use AI quota.

FOLDER STRUCTURE
owner-dashboard/
├── index.html — Hardened Login / Registration / Forgot Password / Magic Link / Safe Redirect
├── dashboard.html — Branded Command Center: Pending claims, 4-step Setup Progress Checklist, SMS Wallet strip, Bookings tab, Wallet & Statement tab, Pay Now & Top Up modals
├── claim.html — Branded Claim submission page with duplicate check & 3-step next-steps guide
├── edit-listing.html — Branded 5-Step Guided Business Editor (`Contacts & Hours → Story & Info → Location & Details → Photos → Review & Save`)
├── booking-setup.html — Branded 4-Step Custom Booking Page Builder (`Menu & Prices → Direct Payments → Booking Rules → Preview & Finish`)
├── how-it-works.html — Branded Owner guide
├── firebase.json — Hosting config with HTTP security headers
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file

DEPLOY / PUBLISH
Publish with `firebase deploy --only hosting` from `owner-dashboard` (use `set NODE_OPTIONS=--dns-result-order=ipv4first` if network drops). Hard-refresh (`Ctrl+F5`) after deploy.

CONTACT
WhatsApp: 0741 986 556
Email: info@kedirectory.co.ke