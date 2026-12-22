# Knowledge Base — KEDIRECTORY OWNER DASHBOARD V2.9 (PHASE 5 COMPLETE + QUICK SHARE & SEO LINKING)

PROJECT OVERVIEW
A dedicated web app for Kenyan Business Owners to claim existing listings or create their own new business page on Kedirectory, view their page, monitor page health & visitor analytics, share & link their page across Google Maps & social media for external SEO backlinks, manage customer bookings and SMS credits, edit their presence, set up direct manual payment details, and configure booking rules and visual catalogs.
Deployed to `https://owners.kedirectory.co.ke` (Firebase Hosting target: `owner-dashboard-d723e`). Connects to Firebase project `directory-engine-7a41f`.

STACK
Vanilla HTML/CSS/JS + Firebase JS SDK v9.23.0 compat (Auth, Firestore, Functions) + Firebase Hosting. (Admin repo uses v10.12.0.)

LIVE DOMAIN & TARGETS
- Primary Domain: `owners.kedirectory.co.ke`
- Fallback URL: `owner-dashboard-d723e.web.app`
- Hosting Config (`firebase.json`): HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`) + `no-cache, no-store, must-revalidate` on `.js`/`.css`.

AUTHENTICATION & ACCOUNT RECOVERY (V2.3 / V2.5)
Firebase Auth (Email/Password + Forgot Password + Magic Link). Registration is open to anyone; owners can immediately claim an existing listing or submit a new business page via `create-listing.html`, and business editing/booking tools unlock once Admin approves their claim or submission.
Hardened Login & Registration (`index.html`):
- **Three Modes (`signin` | `signup` | `reset`):**
  - **Sign In:** Email + Password with Show/Hide toggle, `Forgot password?` link, and unified anti-enumeration error messaging (`"Incorrect email or password..."` regardless of `user-not-found` vs `wrong-password`).
  - **Sign Up:** Email + Password (minimum 8 characters enforced) + **Confirm Password** (type password twice) with Show/Hide toggles on both inputs and non-enumerating registration feedback.
  - **Forgot Password Recovery:** Uses `auth.sendPasswordResetEmail(email)` with strict anti-enumeration UX (returns the exact same neutral confirmation for valid emails and `auth/user-not-found`, while still handling `auth/invalid-email` and `auth/too-many-requests`).
- **Magic Link (`sendSignInLinkToEmail` + `isSignInWithEmailLink`):** Uses `window.location.origin + '/index.html'` as the `continueUrl` so `localStorage.emailForSignIn` stays on the same origin (`owners.kedirectory.co.ke` or `owner-dashboard-d723e.web.app`).
- **Safe Relative `?redirect=` Handling (`getSafeRedirectTarget`):** Preserves internal redirects (such as from `claim.html?dir=...&id=...` or `create-listing.html`) using a strict relative-path allowlist (`claim.html`, `create-listing.html`, `dashboard.html`, `edit-listing.html`, `booking-setup.html`, `how-it-works.html`), blocking external/open-redirect URLs.

ECOSYSTEM BRANDING (V1.9.2 / V2.2 / V2.5)
All Owner Dashboard pages (`index.html`, `claim.html`, `create-listing.html`, `dashboard.html`, `edit-listing.html`, `booking-setup.html`, `how-it-works.html`) share the unified Kedirectory visual identity matching `kedirectory.co.ke`:
- `KE` SVG favicon and white header with blue `KE` badge (`#0066cc`) + `Directory Owners` branding.
- Shared CSS design tokens (`--primary: #0f172a`, `--accent: #0066cc`, `--booking: #ea580c`, `--bg: #f8fafc`, `--border: #e2e8f0`, `--radius: 12px`, `--shadow`).
- Identical dark navy (`#0f172a`) footer across every page featuring the Kedirectory Helpline (`0741 986 556`), copyright, and links to Public Site, About, Privacy, and Owner Guide (`how-it-works.html`).

THE CLAIM WORKFLOW (V2.6)
1. Public Site: Owner sees their business on `kedirectory.co.ke` and clicks "Claim this business".
2. Redirect:
   - Directory listings route to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
   - Standalone `businesses` pages (`niche_location` and legacy `/business/{slug}/`) route to `owners.kedirectory.co.ke/claim.html?dir=__business__&id={businessId}`.
   - (If logged out, `claim.html` redirects to `index.html?redirect=...` and returns after sign-in.)
3. Submission (`claim.html`): Reads `directories/{dirId}` OR `businesses/{listingId}` (when `dir === '__business__'`), checks if already owned or already has a `pending` claim in `claims` (`where('ownerUid', '==', user.uid)`), displays reassurance badges, and creates a `claims` document with exact 7-key schema (`directoryId` — including `'__business__'` — `listingId`, `listingName`, `ownerUid`, `ownerEmail`, `status: 'pending'`, `createdAt`) enforced by `firestore.rules`. After submission, shows a 3-step **"What happens next?"** guide + **Go to My Dashboard →** CTA.
4. Admin Approval: Admin approves via `adminApproveClaim` Cloud Function, which writes `ownerUid`, `verified: true`, 14-day trial (`trialStartedAt`, `trialEndsAt`), `actionsLocked: null`, and `aiUpdateCount: 0` across both `directories` and `businesses`.

THE SELF-CREATION WORKFLOW (V2.5 / V2.6)
1. **Create Business Entry (`dashboard.html` → `create-listing.html`):** Signed-in (or newly registered) owners click **`+ Create Business Page`** in `dashboard.html` (or visit `create-listing.html`, which redirects logged-out visitors through `index.html?redirect=create-listing.html`).
2. **Minimal Submission Form (`create-listing.html`):** Collects Business Name, Niche (dynamically loaded from Firestore `nicheFields` + `"Other / custom category"`), Town/Location with **~200 Kenyan Town → County auto-fill (`lookupKenyaCounty`, enforcing Hindi = Lamu County)**, County (auto-filled while respecting manual overrides on other towns), Kenyan Phone (`07xx`/`01xx`/`+254`), WhatsApp (optional), Short Summary, Written Directions, **Google Maps Pin Extractor** (local `extractCoordsFromMapsUrl` parser + `resolveMapLink` short-link resolver + 30-second guide, optionally passing `coordinates`), and Operating Hours — clearly informing owners that Photos, Business Story, Online Bookings, and AI updates unlock right after approval.
3. **Live Duplicate Detection (`checkBusinessDuplicate`):** Runs debounced while typing name/phone/town; if a matching business already exists in `directories`, `businesses`, or pending `listingSubmissions`, displays a warning card prompting the owner to **Claim This Listing Instead →** (`claim.html?dir=...&id=...`, supporting both directory IDs and `__business__` via `claimDirectoryId` / `claimListingId`).
4. **Rate-Limited Submission (`submitNewBusinessListing`):** Submits via Cloud Function (which runs Brain Matcher and writes `listingSubmissions`), then shows a 3-step **"What happens next?"** screen.
5. **Admin Approval & Unified Pipeline:** Admin approves into either an existing directory (`directories/{dirId}.listings[]`) or as a standalone `niche_location` page (`businesses/{routeDirectory}__{slug}`), with `verified: true`, 14-day trial, and initial AI Summary/FAQs/Blog. From that moment on, the owner uses the exact same `dashboard.html`, `edit-listing.html` (`?dir=__business__&id={businessId}` for standalone), `booking-setup.html` (`?dir=__business__&id={businessId}`), SMS Wallet, M-Pesa renewal, and Standing Gate.

QUICK SHARE & EXTERNAL SEO LINKING ENGINE (V2.9)
`dashboard.html` features a dedicated **`📤 Share & Link`** modal accessible from both **My Businesses** cards and **Page Health & Analytics** cards (`openShareModal`):
- **Live URL & Direct Booking Links:** 1-tap copy of the public listing URL (`https://kedirectory.co.ke/{dir}/{slug}/`), plus direct deep-link anchor (`#booking_showcase`) when online bookings are enabled.
- **Native Phone Share Sheet:** Uses `navigator.share` on mobile devices with fallback for direct system sharing (WhatsApp, Instagram, SMS, etc.).
- **Google Maps & Google Business Profile Integration:** Provides 1-tap link copying and a clear 3-step walkthrough to paste the Kedirectory link into Google Business Profile under Website, Social profiles, or Menu/Booking link — creating strong local SEO signals.
- **Social Media Quick Share:** 1-tap pre-filled share URLs for WhatsApp, Facebook, and X (Twitter), plus a formatted bio snippet (`📍 Business Name — Niche in Town 👇 URL`) ready to paste into Instagram and TikTok profiles.
- **Website Backlink Button Snippet:** Generates keyword-rich HTML link code (`<a href="..." target="_blank" rel="noopener">Business Name — Niche in Town on Kedirectory</a>`) with zero `nofollow`, empowering business owners to create authoritative external backlinks from their own websites directly to their Kedirectory page. These external signals feed into Kedirectory's 3-way internal linking mesh to boost overall domain and page authority.

OWNER DASHBOARD PAGES (V2.2 / V2.5 / V2.6 / V2.7 / V2.8 / V2.9)
- `index.html` — Hardened Login / Registration / Forgot Password / Magic Link / Safe `?redirect=` (including `create-listing.html`).
- `claim.html` — Claim submission supporting both `directories/{dirId}` and standalone `businesses` (`?dir=__business__&id={businessId}`), duplicate check & 3-step next-steps guide.
- `create-listing.html` — Self-creation minimal form with dynamic `nicheFields` dropdown + custom niche, ~200 Kenya Town → County auto-fill (`Hindi → Lamu County`), Google Maps Pin Extractor (`resolveMapLink` + local parser + 30s guide), live duplicate check (including `__business__`) & 3-step next-steps guide.
- `dashboard.html` — Command Center reading `directories`, `businesses` (`where('ownerUid', '==', uid)`), `claims`, `listingSubmissions`, `paymentRequests`, `wallets/{ownerUid}`, `walletTransactions`, `walletTopUpRequests`, `bookings`, `ownerNotifications`, and `ownerGetAnalytics`:
  - **Header Notification Bell & Drawer:** `#ownerAlertBellBtn` + live unread badge `#ownerAlertBadge` + slide-over `#ownerAlertsDrawer` powered by `ownerListNotifications` & `ownerMarkNotificationRead` (`trial_expiring`, `renewal_upcoming`, `subscription_expired`, `page_creation_failed`), 60s visibility polling, individual/bulk mark-read, and 1-tap `Pay / Renew` shortcut.
  - Live Standing Banner + Zero-Wallet Booking Alert Banner.
  - Dark **SMS Wallet Strip** (`SMS Wallet Balance`, `Est. SMS Alerts Left`, `SMS Sent This Month`, `+ Top Up Wallet`, `Statement →`) with note that listing page & AI Chat remain 100% free.
  - **4 Tabs** (horizontally scrollable on mobile; supports `?tab=` & `#hash` deep linking):
    1. **My Businesses:** `+ Create Business Page` CTA, pending claims & pending/rejected `listingSubmissions` status boxes, unified business cards across both directory listings and standalone `businesses` pages (`/{routeDirectory}/{slug}/` or `/business/{slug}/`), cover thumbnail, `Bookings ON/OFF` & item count badges, live **Health / Views / Leads** mini pills (`hydrateListingMiniHealth`) linking to Analytics, dynamic **4-Step Setup Progress Checklist** with progress bar and deep-links (`&step=1..4` / `booking-setup.html`), smart `Continue Setup` CTA, **`📤 Share & Link`** modal CTA, `📅 Booking Page`, `🌐 View Live Page ↗`, Standing/Draft/Payment badges, and **Pay Now / Renew** modal (`submitPaymentRequest`, supporting both `directory` and `business` targets, defaulting to `KES 2,000 / year` unless customized via `annualPriceKES`).
    2. **Page Health & Analytics (`ownerGetAnalytics`, V2.8 — Phase 5D):** Mobile-friendly 7d/30d/90d period selector, 4 overview KPI cards (`Avg Page Health 0–100`, `Page Views`, `Customer Leads & Conversion %`, `Booking Requests & Confirmed KES`), inline SVG Daily Views & Leads chart with interactive tap/hover tooltips, Customer Contact Channels bar breakdown (`Phone Call Clicks`, `WhatsApp Clicks`, `Google Maps Pins`, `Book Now Clicks`, `AI Chat Opens`, `Website & Social Clicks`), Bookings & SMS Wallet Health bar, and per-business **0–100 Page Health Score** cards with standing badge, 9-metric performance chips, **`📤 Share & Link`** shortcut, **1-tap "Boost Your Score" checklist** (`+X pts` links straight to `edit-listing.html?&step=...`, `booking-setup.html`, or `Renew Now`), and clear ROI / Locked warning banner.
    3. **Customer Bookings:** Live pending counter badge, filter pills, customer-selected items & `Est. Total KES`, payment choice & M-Pesa ref badges, `Rules Accepted` indicator, dynamic niche answers, tap-to-call, `[Confirm]`, `[Decline]`, `[Mark Completed]` (`ownerRespondBooking`), free `[WhatsApp Customer]` fallback, and low-wallet modal.
    4. **SMS Wallet & Statement:** Pending top-up badges + M-Pesa-style usage statement ledger + **Top Up SMS Wallet** modal (`submitWalletTopUp` via M-Pesa `0741 986 556`, Steve Macharia).
- `edit-listing.html` — 5-Step Guided Business Editor supporting both directory listings and standalone `businesses` documents (`?dir=__business__&id={businessId}`), `?step=1..5` deep links, clickable step tabs, `← Back` / `Next →`, quick `💾 Save Now`, `novalidate` + JS validation across hidden steps, and Pay to Unlock modal (defaulting to `KES 2,000 / year` unless customized via `annualPriceKES`):
  - **Step 1: Contacts & Hours** — Business Name, Phone, WhatsApp, Operating Hours, Email, Website, Facebook/Instagram/X links.
  - **Step 2: Story & Info** — Short Business Summary + **Your Business Story** (`#bizOwnerStory`) with writing prompts.
  - **Step 3: Location & Details** — Written Directions, **Google Maps Pin Extractor** (`#bizMapsLink` + local URL parser `extractCoordsFromMapsUrl` + `resolveMapLink` Cloud Function + 30-second guide + `Lat/Lng` + map test), and **Specific Details for {Niche}** (`nicheFields/{nicheSlug}`, supporting `field.nicheSpecificKey || field.fieldName`, price & toggle fields excluded).
  - **Step 4: Photos** — Main Business Cover Photo (updates live immediately even when locked) and Categorized Photo Gallery with AI dynamic category chips (`getNicheGalleryCategories`). All uploads go through `uploadGalleryPhotoToImages` (never direct Storage).
  - **Step 5: Review & Save** — Live 5-item Review Checklist with `Edit` jump buttons, Read-Only Live AI Preview, Online Bookings toggle (`toggleListingBookings`) + shortcut to `booking-setup.html`, and final Save (Typo Check `sanitizeOwnerInput` → `runOwnerUpdatePipeline`).
- `booking-setup.html` — 4-Step Custom Booking Page Builder supporting both directory listings and standalone `businesses` documents (`?dir=__business__&id={businessId}`, routing `saveListingBookingItems` & `toggleListingBookings` with `targetType: 'business'`), with `toggleListingBookings` pinned at top:
  - **Step 1: Menu & Prices** — Welcome Note (`bookingPageIntro`), AI Niche Starter (`bookingCatalogTemplate` 1-tap categories & sample items), Add/Edit bookable item form (`bookingItems`, KES price, unit, availability, 0–3 WebP photos via `uploadGalleryPhotoToImages`), and configured items list.
  - **Step 2: Direct Payments** — Optional payment preferences (`acceptsPayOnArrival`, `acceptsPayAfterConfirm`, `acceptsPayBefore`) + Till, Paybill & Account, M-Pesa Phone, Account Name, Payment Note (zero Kedirectory commission; customer never forced to pay upfront).
  - **Step 3: Booking Rules** — Advance notice, service mode, cancellation policy, AI rule suggestion chips, and up to 12 custom rules (`bookingRulesConfig`).
  - **Step 4: Preview & Finish** — Real-time Live Customer Preview showing items, photos, payment details, rules, and AI booking questions.
- `how-it-works.html` — Explains 14-day free trial, what locks vs stays live, SEO & AI value, standard `KES 2,000 / year` M-Pesa payment (`0741 986 556`), and official support contact details (`0741 986 556` & `info@kedirectory.co.ke`).

NICHE FIELD SOURCE (V1.6 / V2.5)
`create-listing.html`, `edit-listing.html`, and `booking-setup.html` read niches and niche-specific fields (`nicheName`, `fields`, `bookingFormFields`, `bookingCatalogTemplate`) purely from Firestore `nicheFields/{nicheSlug}`.

STANDING, PAYMENT & DRAFT FLOW (V1.7 — Phase A / V2.5 / V2.7)
Standing check (`getOwnerStandingDetails` / `getListingStanding`, matching Engine & Backend) applies identically to both claimed directory listings and standalone `businesses` pages:
- `actionsLocked === true` → Locked.
- `actionsLocked === false` → Unlocked unless `actionsUnlockedUntil` has expired (1 year after payment approval).
- `actionsLocked == null` → Trial date decides (`trialEndsAt` expired → Locked; otherwise active 14-day trial).
Pay Now / Early Payment: Available on ALL claimed/created listings via M-Pesa `0741 986 556` (Steve Macharia), defaulting to `KES 2,000 / year` unless overridden per listing by Admin (`annualPriceKES`).

BOOKINGS & SHARED SMS WALLET FLOW (V2.1 — Phase E+)
- **One Shared Wallet Per Owner (`wallets/{ownerUid}`):** Covers all claimed and self-created listings (`smsPriceKES` default `1.00`; AI Chat remains 100% free). Manual M-Pesa top-up (`submitWalletTopUp`).
- **Managing Bookings (`dashboard.html`):** Owner receives instant SMS from `TALK-SASA` on new bookings (1 SMS deducted). Owner reviews customer's selected items, payment preference, M-Pesa code (if paid early), and `Rules Accepted` check, then clicks **`[Confirm]`** or **`[Decline]`** (`ownerRespondBooking`), sending an SMS to the customer (1 SMS deducted). Low-wallet modal offers top-up, free WhatsApp confirmation, or no-SMS update.

GALLERY & MAIN PHOTO (V1.8 — Phase B)
All photo uploads go through `uploadGalleryPhotoToImages` Cloud Function to the second Firebase project (`kedirectory-images.firebasestorage.app`, `1400px` WebP, 8 MB limit, AI alt text). Owner Dashboard does NOT load `firebase-storage` and does NOT write to the main Storage bucket.
- Main Business Photo (Cover): Instant preview, applies **live** immediately even when locked (`runOwnerUpdatePipeline`).
- Categorized Photo Gallery: AI category chips, multi-select upload per category, editable alt text. When locked, saves into `listing.draft.gallery`.

OWNER STORY — E-E-A-T AUTOMATIC AI CHAIN (V1.9 — Phase C)
`edit-listing.html` provides **"Your Business Story"** (`#bizOwnerStory`) inside Step 2. When saved, `applyOwnerUpdateAndAI` automatically runs **Step 0 (`cleanOwnerStoryWithAI`)** first, then chains **Summary → FAQs → Blog** (up to 5/month quota). `ownerStory` feeds AI content and Chat Assistant behind the scenes and is never printed raw.

THE OWNER EDIT PIPELINE & DATA BOUNDARIES (V1.9.1 / V2.3 / V2.5 / V2.6 / V2.8 / V2.9)
When an owner clicks Save in `edit-listing.html`:
Typo Check (`sanitizeOwnerInput`) → Smart AI Orchestrator (`runOwnerUpdatePipeline`) enforces strict server-side field allowlist (`sanitizeOwnerUpdatePayload`) and handles Draft Mode vs Live Path across both `directories` and `businesses` docs.
Booking catalog items (`bookingItems`), welcome intro, direct payment setup (`bookingPaymentConfig`), and rules (`bookingRulesConfig`) save via `saveListingBookingItems`.
Strict Mutation Boundary (Verified V2.3 / V2.5 / V2.6 / V2.8 / V2.9):
- Owner Dashboard writes **ZERO** direct changes to `directories`, `businesses`, `listingSubmissions`, `wallets`, `walletTransactions`, `bookings`, `paymentRequests`, `walletTopUpRequests`, `ownerNotifications`, `analyticsTotals`, `analyticsDaily`, or Firebase Storage.
- `create-listing.html` submits strictly through `submitNewBusinessListing` Cloud Function (`listingSubmissions` rules enforce `allow create: if false;`), and uses `resolveMapLink` for short Google Maps links.
- `dashboard.html` reads and marks owner alerts via `ownerListNotifications` and `ownerMarkNotificationRead`, and loads Page Health & visitor analytics strictly via `ownerGetAnalytics` (preserving pre-claim historical page views and leads).
- The ONLY direct Firestore write from Owner Dashboard is `claim.html` creating a `claims` doc, which `firestore.rules` strictly locks to `ownerUid == request.auth.uid`, `status == 'pending'`, exact 7-key schema, email match, and string size caps.

OWNER CAN EDIT
Business Name, Bookings Toggle, Booking Catalog (items, prices, 0–3 photos), Direct Payment Details, Booking Rules & Conditions, Main Business Photo (Cover), Phone, WhatsApp, Email, Website, Social Links, Short Description, Written Directions, Hours, Owner Story, Niche-Specific Details, Coordinates, and Categorized Photo Gallery.

OWNER CANNOT EDIT
AI Summary, FAQs, Blog Article, AI Booking Form Fields (`nicheFields/{nicheSlug}.bookingFormFields`), customer name/phone on bookings, wallet balance/ledger (`wallets`, `walletTransactions`), analytics counters (`analyticsTotals`, `analyticsDaily`), directory location, URL slug, `routeDirectory`, `verified`, `ownerUid`, `coOwnerUids`, `actionsLocked`, `actionsUnlockedUntil`, `trialEndsAt`, `annualPriceKES`, `directoryPosition`, `aiUpdateCount`, `paymentHistory`.

LOCATION CLARITY (V1.4 / V2.5 / V2.6)
All AI content prompts and self-creation submissions enforce the rule: "If the location name is 'Hindi', it refers to the town of Hindi in Lamu County, Kenya. ALWAYS write in English." `create-listing.html` also includes `lookupKenyaCounty` (~200 Kenyan towns/estates) automatically populating `Lamu County` for Hindi.

AI QUOTA TRACKING
5 AI runs/month per listing (resets 1st of next month). Gallery, Main Photo, Booking catalog items, payments, rules, and sharing actions do NOT use AI quota.

FOLDER STRUCTURE
owner-dashboard/
├── index.html — Hardened Login / Registration / Forgot Password / Magic Link / Safe Redirect
├── dashboard.html — Branded Command Center: Header Notification Bell & Drawer (`ownerListNotifications`/`ownerMarkNotificationRead`), Pending claims & submissions, `+ Create Business Page` CTA, 4-step Setup Progress Checklist, Quick Share & Link My Page modal (`openShareModal`), Live Health/Views/Leads mini pills, Page Health & Analytics tab (`ownerGetAnalytics`, SVG chart, 0–100 Health Score + 1-tap fixes, ROI), SMS Wallet strip, Bookings tab, Wallet & Statement tab, Pay Now (default `KES 2,000 / year`) & Top Up modals
├── claim.html — Branded Claim submission page supporting both `directories` & standalone `__business__` docs, duplicate check & 3-step next-steps guide
├── create-listing.html — Branded Self-Creation submission page with dynamic `nicheFields`, ~200 Kenya Town → County auto-fill (`Hindi → Lamu County`), Google Maps Pin Extractor (`resolveMapLink` + local parser + 30s guide), live duplicate check (including `__business__`) & 3-step next-steps guide
├── edit-listing.html — Branded 5-Step Guided Business Editor (`Contacts & Hours → Story & Info → Location & Details` with Google Maps Pin Extractor `→ Photos → Review & Save`) for both `directories` & `businesses`, plus Pay to Unlock modal (default `KES 2,000 / year`)
├── booking-setup.html — Branded 4-Step Custom Booking Page Builder (`Menu & Prices → Direct Payments → Booking Rules → Preview & Finish`) for both `directories` & `businesses`
├── how-it-works.html — Branded Owner guide (standard `KES 2,000 / year` M-Pesa payment details)
├── firebase.json — Hosting config with HTTP security headers
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file (V2.9)

DEPLOY / PUBLISH
Publish with `firebase deploy --only hosting` from `owner-dashboard` (use `set NODE_OPTIONS=--dns-result-order=ipv4first` if network drops). Hard-refresh (`Ctrl+F5`) after deploy.

CONTACT
WhatsApp: 0741 986 556
Email: info@kedirectory.co.ke