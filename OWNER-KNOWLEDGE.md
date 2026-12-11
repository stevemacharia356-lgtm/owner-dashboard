# KNOWLEDGE.md — KEDIRECTORY OWNER DASHBOARD V2.0 (CURRENT STATE)

PROJECT OVERVIEW
A dedicated web app for Business Owners to claim their listings on Kedirectory, view their page, manage customer bookings and SMS credits, and edit their presence.
Deployed to owners.kedirectory.co.ke (Firebase Hosting target: owner-dashboard-d723e).

STACK
Vanilla HTML/CSS/JS + Firebase SDK (Auth, Firestore, Storage, Functions) + Firebase Hosting.
Firebase compat version here is 9.23.0 (the Admin repo is 10.12.0). Drift logged, NOT unified.

LIVE DOMAIN
owners.kedirectory.co.ke
Fallback URL: owner-dashboard-d723e.web.app

AUTHENTICATION
Firebase Auth (Email/Password + Magic Link).
Registration is open to anyone, but they cannot see or edit anything until they successfully claim a listing and it is approved by the Admin.

ECOSYSTEM BRANDING (V1.9.2)
All 5 Owner Dashboard pages (`index.html`, `dashboard.html`, `edit-listing.html`, `claim.html`, `how-it-works.html`) share the unified Kedirectory visual identity matching `kedirectory.co.ke`:
- `KE` SVG favicon and white sticky-style header with blue `KE` badge (`#0066cc`) + `Directory Owners` branding.
- Shared CSS design tokens (`--primary: #0f172a`, `--accent: #0066cc`, `--booking: #ea580c`, `--bg: #f8fafc`, `--border: #e2e8f0`, `--radius: 12px`, `--shadow`).
- Identical dark navy (`#0f172a`) footer across every page featuring the Kedirectory Helpline (`0741 986 556`), copyright, and links to the Public Site, About, Privacy, and Owner Guide (`how-it-works.html`).

THE CLAIM WORKFLOW
Public Site: Owner sees their business on `kedirectory.co.ke` and clicks the orange "Claim this business" button.
Redirect: Sent to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
Submission: They log in and submit the claim. A doc is created in `claims` collection with `status: "pending"`.
Admin Approval: Admin reviews in Admin Dashboard and clicks "Approve". Triggers `adminApproveClaim` Cloud Function.
Ownership: The Cloud Function injects the owner's `uid` into the listing's `ownerUid`, sets `verified: true`, starts the 14-day trial (`trialStartedAt`, `trialEndsAt`), sets `actionsLocked: null` (so Day 15 auto-locks unless paid), and initializes `aiUpdateCount: 0`.

OWNER DASHBOARD PAGES
`index.html` (Login/Register): Email/Password + Magic Link (`sendSignInLinkToEmail` + `isSignInWithEmailLink`), branded with `KE` header & navy footer.
`claim.html` (Claim Form): Fetches listing from URL params. Checks if already claimed. Submits claim to Firestore (`claims` collection), branded with `KE` header & navy footer.
`dashboard.html` (My Dashboard): Fetches directories, owner's `paymentRequests`, `wallets/{ownerUid}`, `walletTransactions`, `walletTopUpRequests`, and `bookings`. Features:
  - Live Standing Banner + Zero-Wallet Booking Alert Banner (alerts when a new booking arrived without SMS due to empty wallet).
  - Dark **SMS Wallet Strip** (`SMS Wallet Balance`, `Est. SMS Alerts Left`, `SMS Sent This Month`, `+ Top Up Wallet`, `Statement →`).
  - 3 Tabs: **My Listings** (with `Bookings ON`/`OFF` badge, Standing, Draft & Payment badges, **Pay Now / Renew** modal), **Bookings** (live pending counter badge, filter pills `All/Pending/Confirmed/Completed/Declined`, dynamic niche answers, tap-to-call, `[Confirm]`, `[Decline]`, `[Mark Completed]`, free `[WhatsApp Customer]` fallback, plus smart Low-Wallet modal), and **SMS Wallet & Statement** (pending top-up badges + M-Pesa-style usage statement ledger).
  - **Top Up SMS Wallet** modal (`submitWalletTopUp`): quick amount chips (`KES 50/100/200/500`), manual M-Pesa (`0741 986 556`, Steve Macharia), M-Pesa code input.
`edit-listing.html` (Editor): Full form to edit Name, **Online Bookings ("Book Now" Button)** toggle + live customer form preview (`toggleListingBookings`), Main Business Photo (Cover/Thumbnail with live preview & immediate live update even when locked), Phone (used automatically for owner booking SMS alerts), WhatsApp, Email, Website, Hours, Social Links, Description, Directions, **About the Business (Your Story)**, Niche-Specific Fields, Coordinates (Lat/Lng), and Categorized Photo Gallery (with AI-suggested dynamic category chips). Supports Draft Mode when locked. Branded with `KE` header & navy footer.
`how-it-works.html` (Guide): Explains the 14-day free trial, what locks vs. what stays live on Google/kedirectory.co.ke, SEO & AI value, how to pay via M-Pesa (`0741 986 556`, Steve Macharia), and support contact details, branded with dark hero, `KE` header & navy footer.

NICHE FIELD SOURCE (V1.6)
`edit-listing.html` reads niche-specific fields purely from Firestore `nicheFields/{nicheSlug}`. There are no hardcoded field arrays in the Owner Dashboard.
Niche extraction order: `dirData.nicheSlug`, then `dirData.niche`, then `dirData.directory`, then `dirData.slug`, then the URL `dir` param — lowercased and trimmed.

STANDING, PAYMENT & DRAFT FLOW (V1.7 — Phase A)
Standing check (`getOwnerStandingDetails` / `getListingStanding`, matching Engine & Backend):
- `actionsLocked === true` → Locked (force-locked by Admin).
- `actionsLocked === false` → Unlocked unless `actionsUnlockedUntil` has expired (1 year after payment approval).
- `actionsLocked == null` → Trial date decides (`trialEndsAt` expired → Locked; otherwise active 14-day trial).
Pay Now / Early Payment:
- **Pay Now** is available on ALL claimed listings — locked, in active 14-day trial, or active paid renewal.
- Payment modal displays the listing's `annualPriceKES` (default `5000`), M-Pesa number `0741 986 556` with Copy button, Business/Account Name `Steve Macharia`, optional M-Pesa confirmation code input, and **I have paid — notify Kedirectory** button calling `submitPaymentRequest`.

BOOKINGS & SHARED SMS WALLET FLOW (V2.0 — Phase E)
- **Booking Toggle & AI Form Preview (`edit-listing.html`):**
  - Default OFF. Toggling ON calls `toggleListingBookings` which sets `bookingsEnabled: true` and lazily generates `nicheFields/{nicheSlug}.bookingFormFields` via AI if not already cached.
  - Displays a live read-only preview (*"This is what customers will see when they click Book Now"*) showing AI niche fields + universal customer fields. Owners cannot customize booking fields.
  - Note: Changes go live on `kedirectory.co.ke` on the next site publish.
- **One Shared Wallet Per Owner (`wallets/{ownerUid}`):**
  - Covers all claimed listings owned by that account (`smsPriceKES` default `1.00`; AI Chat remains 100% free and does NOT use wallet credit).
  - **Manual M-Pesa Top-Up (`submitWalletTopUp`):** Owner sends min `KES 10` to `0741 986 556` (Steve Macharia), enters M-Pesa code, clicks *"I have paid — Top Up Wallet"*. Admin approves in Admin Dashboard (`SMS Wallets` tab), crediting balance immediately and logging to `walletTransactions`.
  - **Managing Bookings (`dashboard.html`):** Owner receives instant SMS from `TALK-SASA` on their listing's Phone Number when a customer books (1 SMS deducted). Owner clicks **`[Confirm]`** or **`[Decline]`** (`ownerRespondBooking`), sending an SMS to the customer (1 SMS deducted). If wallet balance is too low (`needsTopUp`), owner can choose **Top Up Wallet**, **Update Status & Message Customer on WhatsApp (Free KES 0)**, or **Update Without SMS**.

GALLERY & MAIN PHOTO (V1.8 — Phase B)
Photo hosting uses the second Firebase project (`kedirectory-images.firebasestorage.app`) via `uploadGalleryPhotoToImages` Cloud Function (bypasses legacy 403 storage issues):
- Client-side compression: `compressImageToBase64(file, 1600, 0.88)` before calling Cloud Function (server saves crisp 1400px WebP at Q85 + AI alt text).
- **Main Business Photo (Page Cover):** Owners can upload/change `thumbnail` & `thumbnailAlt` anytime with instant preview. Even when the listing is locked after 14 days, `runOwnerUpdatePipeline` applies `thumbnail` and `thumbnailAlt` **live** immediately so the public page always looks sharp and professional.
- **Categorized Photo Gallery:**
  - Dynamic AI Category Chips: `loadNicheGalleryCategories` calls `getNicheGalleryCategories` to display niche-tailored category chips stored permanently in `nicheFields/{nicheSlug}.galleryCategories` (plus custom category input).
  - Multi-select file upload per category, editable AI alt text, remove photo/category buttons.
  - Shape saved: `[{ category, photos: [{ src, alt }] }]`.
  - **14-Day Lock Protection:** When locked, gallery changes save into `listing.draft.gallery` (until payment is approved), and on the public website full-size photo viewing is gated (`"Full photo unavailable"`).

OWNER STORY — E-E-A-T AUTOMATIC AI CHAIN (V1.9 — Phase C)
- `edit-listing.html` provides an **"About the Business (Your Story)"** textarea (`#bizOwnerStory`) with **no manual clean-up button** — owners just write naturally and click Save.
- Pre-fills from `formSource.ownerStory || formSource.ownerStoryRaw || ''` (supports Draft Mode when locked).
- Inside `runOwnerUpdatePipeline` (and on Draft Approval), if `ownerStory` changed and quota allows, Step 0 automatically calls `cleanOwnerStoryWithAI()` to polish typos, grammar, and paragraph structure without inventing facts, saving `ownerStory` (cleaned), `ownerStoryRaw` (original backup), and `ownerStoryCleanedAt` (timestamp), then chains **Summary → FAQs → Blog** using that story.
- `ownerStory` is NOT printed raw on `kedirectory.co.ke`; it feeds the AI Summary, FAQs, Blog Review, and AI Chat Assistant behind the scenes.

THE OWNER EDIT PIPELINE (V1.9.1)
When an owner edits a listing and clicks Save:
Typo Check: `sanitizeOwnerInput` Cloud Function (`pendingCorrections = result.data`) checks `name`, `summary`, `directions`, `hours` (`ownerStory` is cleaned automatically on the server).
Single Write: Sends `{ directoryId, listingId, newData }` to `runOwnerUpdatePipeline` via Admin SDK.
Draft vs. Live Path (inside `runOwnerUpdatePipeline`):
- If listing is **locked**: saves text/niche/gallery/`ownerStory` edits into `listing.draft` (increments `editCount`, skips AI), while **applying `thumbnail` & `thumbnailAlt` live**.
- If listing is **unlocked** (in trial or paid): syncs `phoneDisplay` if `phone` changed without `phoneDisplay`, merges live fields + `gallery` + `thumbnail`, checks `aiTriggerFields` (`name`, `summary`, `phone`, `phoneDisplay`, `whatsapp`, `directions`, `hours`, `nicheSpecific`, `ownerStory`), chains Clean Owner Story → Summary → FAQs → Blog (up to 5/month quota; `gallery` and `thumbnail` do not consume AI quota).
Save confirmation: alerts and redirects to `dashboard.html` after ~2s.

OWNER CAN EDIT
Business Name
Online Bookings Toggle (Enable/Disable "Book Now" on `kedirectory.co.ke`)
Main Business Photo (Page Cover / Thumbnail with instant preview & live update)
Phone Number & WhatsApp Number (Phone also receives booking SMS alerts)
Email & Website
Social Links (Facebook, Instagram, Twitter)
Short Description, Written Directions, Operating Hours
About the Business / Owner Story (auto-polished by AI; feeds Summary, FAQs, Blog, Chat AI)
Niche-Specific Details (from `nicheFields/{nicheSlug}`)
Coordinates (Latitude, Longitude) — with "Preview on Google Maps" button
Categorized Photo Gallery (with AI-suggested niche category chips & custom categories)

OWNER CANNOT EDIT
AI Summary, FAQs, Blog Article (auto-generated, read-only preview)
AI-generated Booking Form Fields (`nicheFields/{nicheSlug}.bookingFormFields`)
Customer name/phone on bookings (`bookings` collection)
Wallet balance, ledger transactions, or `smsPriceKES` (`wallets`, `walletTransactions`)
Directory location (County, Sub-county, Exact Location)
URL slug, `verified`, `ownerUid`
`annualPriceKES` / `directoryPosition` (Admin-controlled)
`aiUpdateCount` / `aiUpdateResetAt`

LOCATION CLARITY (V1.4)
All AI content prompts carry the rule: "If the location name is 'Hindi', it refers to the town of Hindi in Lamu County, Kenya. ALWAYS write in English."

SECURITY & RULES
Firestore Rules:
- Owners can `create` claims. Owners can `read` their own `claims`, `paymentRequests`, `wallets/{ownerUid}`, `walletTransactions`, `walletTopUpRequests`, and `bookings`.
- Only Admin can `update` or `delete` claims, `paymentRequests`, `walletTopUpRequests`, or `bookings`.
- `paymentRequests`, `walletTopUpRequests`, and `bookings` have `allow create: if false`; `wallets` and `walletTransactions` have `allow create, update, delete: if false`.
Cloud Function Guards: Every owner-callable AI/payment/booking/wallet/upload function verifies `ownerUid` / `context.auth` before running.

AI QUOTA TRACKING
5 AI runs/month per listing (resets 1st of next month). Gallery, Main Photo, and Booking toggle updates do NOT use AI quota.

FOLDER STRUCTURE
owner-dashboard/
├── index.html — Branded Login / Registration (Password + Magic Link)
├── dashboard.html — Branded My Listings, SMS Wallet strip, Bookings tab, SMS Wallet & Statement tab, Pay Now & Top Up modals
├── claim.html — Branded Claim submission page
├── edit-listing.html — Branded Editor: Online Bookings toggle + live AI preview, Main Business Photo, Owner Story, dynamic AI gallery chips, Firestore niche fields, Draft Mode + Pay modal
├── how-it-works.html — Branded Owner guide (14-day trial, locking rules, SEO/AI value, M-Pesa payment steps)
├── firebase.json — Hosting config
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file

DEPLOY / PUBLISH
Publish with `firebase deploy --only hosting` from `owner-dashboard`. Hard-refresh (`Ctrl+F5`) after deploy because `*.html` files are not covered by the `*.js`/`*.css` no-cache rule.

CONTACT
WhatsApp: 0741 986 556
Email: stevehungi356@gmail.com