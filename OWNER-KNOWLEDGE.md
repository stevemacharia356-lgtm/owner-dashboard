# Knowledge Base — KEDIRECTORY OWNER DASHBOARD V2.1 (CURRENT STATE)

PROJECT OVERVIEW
A dedicated web app for Business Owners to claim their listings on Kedirectory, view their page, manage customer bookings and SMS credits, edit their presence, set up direct manual payment details, and configure booking rules and visual catalogs.
Deployed to owners.kedirectory.co.ke (Firebase Hosting target: owner-dashboard-d723e).

STACK
Vanilla HTML/CSS/JS + Firebase SDK (Auth, Firestore, Storage, Functions) + Firebase Hosting.
Firebase compat version here is 9.23.0 (Admin repo is 10.12.0).

LIVE DOMAIN
owners.kedirectory.co.ke
Fallback URL: owner-dashboard-d723e.web.app

AUTHENTICATION
Firebase Auth (Email/Password + Magic Link).
Registration is open to anyone, but they cannot see or edit anything until they successfully claim a listing and it is approved by the Admin.

ECOSYSTEM BRANDING (V1.9.2)
All Owner Dashboard pages share the unified Kedirectory visual identity matching `kedirectory.co.ke`:
- `KE` SVG favicon and white sticky-style header with blue `KE` badge (`#0066cc`) + `Directory Owners` branding.
- Shared CSS design tokens (`--primary: #0f172a`, `--accent: #0066cc`, `--booking: #ea580c`, `--bg: #f8fafc`, `--border: #e2e8f0`, `--radius: 12px`, `--shadow`).
- Identical dark navy (`#0f172a`) footer across every page featuring the Kedirectory Helpline (`0741 986 556`), copyright, and links to the Public Site, About, Privacy, and Owner Guide (`how-it-works.html`).

THE CLAIM WORKFLOW
Public Site: Owner sees their business on `kedirectory.co.ke` and clicks the orange "Claim this business" button.
Redirect: Sent to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
Submission: They log in and submit the claim. A doc is created in `claims` collection with `status: "pending"`.
Admin Approval: Admin reviews in Admin Dashboard and clicks "Approve". Triggers `adminApproveClaim` Cloud Function.
Ownership: The Cloud Function injects the owner's `uid` into the listing's `ownerUid`, sets `verified: true`, starts the 14-day trial (`trialStartedAt`, `trialEndsAt`), sets `actionsLocked: null`, and initializes `aiUpdateCount: 0`.

OWNER DASHBOARD PAGES
`index.html` (Login/Register): Email/Password + Magic Link (`sendSignInLinkToEmail` + `isSignInWithEmailLink`).
`claim.html` (Claim Form): Fetches listing from URL params, checks claim status, and submits claim to Firestore (`claims`).
`dashboard.html` (My Dashboard): Fetches directories, owner's `paymentRequests`, `wallets/{ownerUid}`, `walletTransactions`, `walletTopUpRequests`, and `bookings`. Features:
  - Live Standing Banner + Zero-Wallet Booking Alert Banner.
  - Dark **SMS Wallet Strip** (`SMS Wallet Balance`, `Est. SMS Alerts Left`, `SMS Sent This Month`, `+ Top Up Wallet`, `Statement →`).
  - 3 Tabs: **My Listings** (with `Bookings ON/OFF` badge, item count badge, `📅 Booking Page` button linking to `booking-setup.html`, Standing, Draft & Payment badges, **Pay Now / Renew** modal), **Bookings** (live pending counter badge, filter pills, customer-selected items & Est. Total KES, payment choice & M-Pesa reference badges, rules accepted indicator, dynamic niche answers, tap-to-call, `[Confirm]`, `[Decline]`, `[Mark Completed]`, free `[WhatsApp Customer]` fallback, and low-wallet modal), and **SMS Wallet & Statement** (pending top-up badges + M-Pesa-style usage statement ledger).
  - **Top Up SMS Wallet** modal (`submitWalletTopUp`): quick amount chips, manual M-Pesa (`0741 986 556`, Steve Macharia), M-Pesa code input.
`edit-listing.html` (Editor): Full form to edit Name, Online Bookings toggle, prominent shortcut button (`🎨 Customize Booking Page →`), Main Business Photo (Cover/Thumbnail with instant preview & immediate live update even when locked), Phone, WhatsApp, Email, Website, Hours, Social Links, Description, Directions, **About the Business (Your Story)**, Niche-Specific Fields, Coordinates (Lat/Lng), and Categorized Photo Gallery with AI dynamic category chips. Supports Draft Mode when locked.
`booking-setup.html` (Custom Booking Page Builder — V2.1): Dedicated builder accessible from `dashboard.html` and `edit-listing.html`:
  - **Bookings ON/OFF Toggle** + Welcome Note input (`bookingPageIntro`).
  - **AI Niche Starter (`bookingCatalogTemplate`):** AI generates tailored categories, price units, and example items/rules for the niche in Kenya.
  - **Bookable Items Catalog (`bookingItems`):** Add/edit items (meals, rooms, services) with Category, Name, Price (KES), Unit, Description, Availability toggle, and **0 to 3 photos** uploaded & compressed via `uploadGalleryPhotoToImages` (`kedirectory-images` bucket).
  - **Direct Manual Payment Setup (`bookingPaymentConfig`):** Owner configures manual payment options (`acceptsPayOnArrival`, `acceptsPayAfterConfirm`, `acceptsPayBefore`) and enters their Till Number, Paybill Number & Account, M-Pesa Phone, Account Name, and Custom Payment Note (zero Kedirectory commission; customer never forced to pay upfront).
  - **Booking Rules & Conditions (`bookingRulesConfig`):** Owner selects advance notice, service mode, cancellation policy, and adds custom rules (with 1-tap AI rule suggestion chips).
  - **Live Customer Preview:** Real-time preview showing how customers view items, photos, payment details, and rules.
`how-it-works.html` (Guide): Explains the 14-day free trial, what locks vs. what stays live, SEO & AI value, how to pay via M-Pesa (`0741 986 556`), and support contact details.

NICHE FIELD SOURCE (V1.6)
`edit-listing.html` and `booking-setup.html` read niche-specific fields and templates purely from Firestore `nicheFields/{nicheSlug}`.

STANDING, PAYMENT & DRAFT FLOW (V1.7 — Phase A)
Standing check (`getOwnerStandingDetails` / `getListingStanding`, matching Engine & Backend):
- `actionsLocked === true` → Locked.
- `actionsLocked === false` → Unlocked unless `actionsUnlockedUntil` has expired (1 year after payment approval).
- `actionsLocked == null` → Trial date decides (`trialEndsAt` expired → Locked; otherwise active 14-day trial).
Pay Now / Early Payment: Available on ALL claimed listings. M-Pesa number `0741 986 556` (Steve Macharia).

BOOKINGS & SHARED SMS WALLET FLOW (V2.1 — Phase E+)
- **Booking Setup & Catalog (`booking-setup.html`):** Owners configure their catalog items, direct payment details, and rules.
- **One Shared Wallet Per Owner (`wallets/{ownerUid}`):** Covers all claimed listings (`smsPriceKES` default `1.00`; AI Chat remains 100% free). Manual M-Pesa top-up (`submitWalletTopUp`).
- **Managing Bookings (`dashboard.html`):** Owner receives instant SMS from `TALK-SASA` on new bookings (1 SMS deducted). Owner reviews customer's selected items, payment preference, M-Pesa code (if paid early), and `Rules Accepted` check, then clicks **`[Confirm]`** or **`[Decline]`** (`ownerRespondBooking`), sending an SMS to the customer (1 SMS deducted). Low-wallet modal offers top-up, free WhatsApp confirmation, or no-SMS update.

GALLERY & MAIN PHOTO (V1.8 — Phase B)
Photo hosting uses the second Firebase project (`kedirectory-images.firebasestorage.app`) via `uploadGalleryPhotoToImages` Cloud Function (also used for item catalog photos under `Booking-{category}`).
- Main Business Photo (Page Cover): Instant preview, applies **live** immediately even when locked (`runOwnerUpdatePipeline`).
- Categorized Photo Gallery: AI category chips, multi-select upload per category, editable alt text. 14-day lock protection saves into `listing.draft.gallery`.

OWNER STORY — E-E-A-T AUTOMATIC AI CHAIN (V1.9 — Phase C)
`edit-listing.html` provides an **"About the Business (Your Story)"** textarea (`#bizOwnerStory`). When saved, `applyOwnerUpdateAndAI` automatically runs **Step 0 (`cleanOwnerStoryWithAI`)** first, then chains **Summary → FAQs → Blog** (up to 5/month quota). `ownerStory` feeds AI content behind the scenes and is never printed raw.

THE OWNER EDIT PIPELINE (V1.9.1 / V2.1)
When an owner edits a listing and clicks Save:
Typo Check (`sanitizeOwnerInput`) → Smart AI Orchestrator (`runOwnerUpdatePipeline`) handles Draft Mode vs Live Path. Catalog items (`bookingItems`), payment setup (`bookingPaymentConfig`), and rules (`bookingRulesConfig`) save securely via `saveListingBookingItems`.

OWNER CAN EDIT
Business Name, Bookings Toggle, Booking Catalog (items, prices, 0–3 photos), Direct Payment Details, Booking Rules & Conditions, Main Business Photo (Cover), Phone, WhatsApp, Email, Website, Social Links, Short Description, Written Directions, Hours, Owner Story, Niche-Specific Details, Coordinates, and Categorized Photo Gallery.

OWNER CANNOT EDIT
AI Summary, FAQs, Blog Article, AI Booking Form Fields (`nicheFields/{nicheSlug}.bookingFormFields`), customer name/phone on bookings, wallet balance/ledger (`wallets`, `walletTransactions`), directory location, URL slug, `verified`, `ownerUid`, `annualPriceKES`, `directoryPosition`, `aiUpdateCount`.

LOCATION CLARITY (V1.4)
All AI content prompts carry the rule: "If the location name is 'Hindi', it refers to the town of Hindi in Lamu County, Kenya. ALWAYS write in English."

SECURITY & RULES
Firestore Rules: Owners can create claims, read their own claims, paymentRequests, wallets, transactions, topUps, and bookings. Only Admin can update/delete claims, paymentRequests, topUps, or bookings. Cloud function guards verify `ownerUid` / `context.auth`.

AI QUOTA TRACKING
5 AI runs/month per listing (resets 1st of next month). Gallery, Main Photo, Booking catalog items, payments, and rules updates do NOT use AI quota.

FOLDER STRUCTURE
owner-dashboard/
├── index.html — Branded Login / Registration
├── dashboard.html — Branded My Listings, SMS Wallet strip, Bookings tab (with payment choice, M-Pesa ref & rules accepted), Wallet & Statement tab, Pay Now & Top Up modals
├── claim.html — Branded Claim submission page
├── edit-listing.html — Branded Editor with shortcut to `booking-setup.html`, Main Photo, Owner Story, dynamic gallery chips, Firestore niche fields, Draft Mode + Pay modal
├── booking-setup.html — Branded Custom Booking Page Builder (AI niche starter, items with 0–3 photos, manual payment options, AI rule suggestions & live preview)
├── how-it-works.html — Branded Owner guide
├── firebase.json — Hosting config
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file

DEPLOY / PUBLISH
Publish with `firebase deploy --only hosting` from `owner-dashboard`. Hard-refresh (`Ctrl+F5`) after deploy.

CONTACT
WhatsApp: 0741 986 556
Email: stevehungi356@gmail.com