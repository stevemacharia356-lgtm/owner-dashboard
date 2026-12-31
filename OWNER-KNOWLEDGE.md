# Knowledge Base — KEDIRECTORY OWNER DASHBOARD V3.3 (PHASE 0B COMPLETE: OWNER PWA, BRANDED PNG ICONS, NETWORK-FIRST SW, PROMINENT INSTALL BANNER & OFFLINE SUPPORT)

PROJECT OVERVIEW
A dedicated web app for Kenyan Business Owners to claim existing listings or create their own new business page on Kedirectory, view their page, monitor page health & visitor analytics, share & link their page and `#shop` Marketplace storefront across Google Maps & social media for external SEO backlinks, import up to 50 products/items with the 3-Way AI Magic Catalog Importer (Photo OCR / POS CSV / WhatsApp Text), choose their Order / Booking / Both commerce mode, manage customer orders & bookings and SMS credits, edit their presence, set up direct manual payment details (0% commission), and configure booking/delivery rules and visual catalogs.
Deployed to `https://owners.kedirectory.co.ke` (Firebase Hosting target: `owner-dashboard-d723e`). Connects to Firebase project `directory-engine-7a41f`.

STACK
Vanilla HTML/CSS/JS + PWA (`manifest.webmanifest`, `sw.js`, `pwa.js`, `icons/`) + Firebase JS SDK v9.23.0 compat (Auth, Firestore, Functions) + Firebase Hosting. (Admin repo uses v10.12.0.)

LIVE DOMAIN & TARGETS
- Primary Domain: `owners.kedirectory.co.ke`
- Fallback URL: `owner-dashboard-d723e.web.app`
- Crawler Blocking (`robots.txt`): `User-agent: *` / `Disallow: /`
- Hosting Config (`firebase.json`): HTTP security headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Robots-Tag: noindex, nofollow`, `Cross-Origin-Opener-Policy: same-origin`, strict `Content-Security-Policy` locking scripts to `'self'`, `'unsafe-inline'`, `https://www.gstatic.com`, plus explicit `manifest-src 'self'; worker-src 'self';`, `object-src 'none'`, `frame-ancestors 'none'`) + explicit `/sw.js` `no-cache, no-store, must-revalidate` + `/manifest.webmanifest` `Content-Type: application/manifest+json` (`max-age=3600`) + `no-cache, no-store, must-revalidate` on `.js`, `.css`, and `.html` + `*.md` ignored from Hosting deploy.

PROGRESSIVE WEB APP (PWA) & SMART OFFLINE SHELL (PHASE 0B — V3.3)
- **Branded PNG Icon Set (`icons/`):** Generated via `sharp` — orange `#ea580c` KE Owner badge with dark navy `OWNER` pill: `icon-192.png` (192×192), `icon-512.png` (512×512), `icon-maskable-512.png` (512×512 full-bleed safe zone), `apple-touch-icon.png` (180×180 opaque iOS icon).
- **Manifest (`manifest.webmanifest`):** `id: '/owner-app'`, `name: 'Kedirectory Owner Dashboard'`, `short_name: 'KE Owner'`, `start_url: '/dashboard.html'`, `scope: '/'`, `display: 'standalone'`, `orientation: 'portrait-primary'`, `theme_color: '#ea580c'`, `background_color: '#f8fafc'`, referencing `any` + `maskable` icons.
- **Network-First Service Worker (`sw.js`, cache `'ke-owner-shell-v1'`):** Pre-caches all 7 HTML pages (`index.html`, `dashboard.html`, `claim.html`, `create-listing.html`, `edit-listing.html`, `booking-setup.html`, `how-it-works.html`), `pwa.js`, `manifest.webmanifest`, and `icons/*.png`. Uses Stale-While-Revalidate for `how-it-works.html`, `/icons/`, and `/manifest.webmanifest` (instant zero-data Owner Guide access); uses Network-First with cached-page → `/dashboard.html` / `/index.html` → inline offline fallback HTML (never Chrome's dinosaur) for dynamic pages and `pwa.js`. Explicitly bypasses `/sw.js`, `/__/`, `/api/`, POST requests, and all cross-origin Firebase/Cloud Functions/Firestore calls.
- **Owner PWA & Offline Manager (`pwa.js`):**
  - Registers `/sw.js` across all 7 pages.
  - Displays a prominent, high-contrast orange/navy **"📲 Install KE Owner App (< 1 MB)"** banner directly below `<header>` (1-tap Android/Chrome `beforeinstallprompt`, automatic 2-step iPhone Safari guide, Chrome menu fallback if clicked before prompt fires, 7-day dismiss `ke_owner_install_dismissed_at`, automatically hidden when already installed in `standalone` mode; verified installed on desktop as `Kedirectory Owner Dashboard`).
  - Displays calm amber top offline banner (`"You are offline — showing saved info. Turn on mobile data or Wi-Fi to load latest updates or send orders."`), pauses live submit/save/AI/payment/order-action buttons (`data-ke-offline-paused="1"`) while keeping navigation and reading unlocked, shows green toast + dispatches `ke-back-online` on reconnect.
- **All 7 HTML Pages Wired:** `index.html`, `dashboard.html`, `claim.html`, `create-listing.html`, `edit-listing.html`, `booking-setup.html`, and `how-it-works.html` all carry `theme-color: #ea580c`, `apple-mobile-web-app-*`, `manifest.webmanifest`, `icon-192.png`, `apple-touch-icon.png`, and `<script src="/pwa.js"></script>`.

AUTHENTICATION & ACCOUNT RECOVERY (V2.3 / V2.5)
Firebase Auth (Email/Password + Forgot Password + Magic Link). Registration is open to anyone; owners can immediately claim an existing listing or submit a new business page via `create-listing.html`, and business editing/shop/booking tools unlock once Admin approves their claim or submission.
Hardened Login & Registration (`index.html`):
- **Three Modes (`signin` | `signup` | `reset`):**
  - **Sign In:** Email + Password with Show/Hide toggle, `Forgot password?` link, and unified anti-enumeration error messaging (`"Incorrect email or password..."` regardless of `user-not-found` vs `wrong-password`).
  - **Sign Up:** Email + Password (minimum 8 characters enforced) + **Confirm Password** (type password twice) with Show/Hide toggles on both inputs and non-enumerating registration feedback.
  - **Forgot Password Recovery:** Uses `auth.sendPasswordResetEmail(email)` with strict anti-enumeration UX (returns the exact same neutral confirmation for valid emails and `auth/user-not-found`, while still handling `auth/invalid-email` and `auth/too-many-requests`).
- **Magic Link (`sendSignInLinkToEmail` + `isSignInWithEmailLink`):** Uses `window.location.origin + '/index.html'` as the `continueUrl` so `localStorage.emailForSignIn` stays on the same origin (`owners.kedirectory.co.ke` or `owner-dashboard-d723e.web.app`).
- **Safe Relative `?redirect=` Handling (`getSafeRedirectTarget`):** Preserves internal redirects (such as from `claim.html?dir=...&id=...` or `create-listing.html`) using a strict relative-path allowlist (`claim.html`, `create-listing.html`, `dashboard.html`, `edit-listing.html`, `booking-setup.html`, `how-it-works.html`), blocking external/open-redirect URLs.

ECOSYSTEM BRANDING (V1.9.2 / V2.2 / V2.5 / V3.0 / V3.3)
All Owner Dashboard pages (`index.html`, `claim.html`, `create-listing.html`, `dashboard.html`, `edit-listing.html`, `booking-setup.html`, `how-it-works.html`) share the unified Kedirectory visual identity matching `kedirectory.co.ke`:
- `KE` SVG favicon + PNG PWA icons (`icon-192.png`, `apple-touch-icon.png`) and white header with blue `KE` badge (`#0066cc`) + `Directory Owners` branding.
- Shared CSS design tokens (`--primary: #0f172a`, `--accent: #0066cc`, `--booking: #ea580c`, `--bg: #f8fafc`, `--border: #e2e8f0`, `--radius: 12px`, `--shadow`).
- Identical dark navy (`#0f172a`) footer across every page featuring the Kedirectory Helpline (`0741 986 556`), copyright, and links to Public Site, Marketplace (`kedirectory.co.ke/marketplace/`), About, Privacy, and Owner Guide (`how-it-works.html`).

THE CLAIM WORKFLOW (V2.6 / V3.1)
1. Public Site: Owner sees their business on `kedirectory.co.ke` and clicks "Claim this business".
2. Redirect:
   - Directory listings route to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
   - Standalone `businesses` pages (`niche_location` and legacy `/business/{slug}/`) route to `owners.kedirectory.co.ke/claim.html?dir=__business__&id={businessId}`.
   - (If logged out, `claim.html` redirects to `index.html?redirect=...` and returns after sign-in.)
3. Submission (`claim.html`): Reads `directories/{dirId}` OR `businesses/{listingId}` (when `dir === '__business__'`), checks if already owned or already has a `pending` claim in `claims` (`where('ownerUid', '==', user.uid)`), displays reassurance badges (`Free to claim`, `45-day free trial + 20 free SMS`, `Direct customer calls & orders`), and creates a `claims` document with exact 7-key schema (`directoryId` — including `'__business__'` — `listingId`, `listingName`, `ownerUid`, `ownerEmail`, `status: 'pending'`, `createdAt`) enforced by `firestore.rules`. After submission, shows a 3-step **"What happens next?"** guide + **Go to My Dashboard →** CTA.
4. Admin Approval: Admin approves via `adminApproveClaim` Cloud Function, which writes `ownerUid`, `verified: true`, 45-day trial (`trialStartedAt`, `trialEndsAt`), credits 20 free welcome SMS alerts (`creditWelcomeSmsIfEligible`, `welcomeSmsCredited: true` on `wallets/{ownerUid}`), `actionsLocked: null`, and `aiUpdateCount: 0` across both `directories` and `businesses`.

THE SELF-CREATION WORKFLOW (V2.5 / V2.6 / V3.1)
1. **Create Business Entry (`dashboard.html` → `create-listing.html`):** Signed-in (or newly registered) owners click **`+ Create Business Page`** in `dashboard.html` (or visit `create-listing.html`, which redirects logged-out visitors through `index.html?redirect=create-listing.html`).
2. **Minimal Submission Form (`create-listing.html`):** Collects Business Name, Niche (dynamically loaded from Firestore `nicheFields` + `"Other / custom category"`), Town/Location with **~200 Kenyan Town → County auto-fill (`lookupKenyaCounty`, enforcing Hindi = Lamu County)**, County (auto-filled while respecting manual overrides on other towns), Kenyan Phone (`07xx`/`01xx`/`+254`), WhatsApp (optional), Short Summary, Written Directions, **Google Maps Pin Extractor** (local `extractCoordsFromMapsUrl` parser + `resolveMapLink` short-link resolver + 30-second guide, optionally passing `coordinates`), and Operating Hours — informing owners of the 45-day free trial + 20 free welcome SMS alerts and that Photos, Business Story, Online Shop/Bookings, and AI updates unlock right after approval.
3. **Live Duplicate Detection (`checkBusinessDuplicate`):** Runs debounced while typing name/phone/town; if a matching business already exists in `directories`, `businesses`, or pending `listingSubmissions`, displays a warning card prompting the owner to **Claim This Listing Instead →** (`claim.html?dir=...&id=...`, supporting both directory IDs and `__business__` via `claimDirectoryId` / `claimListingId`).
4. **Rate-Limited Submission (`submitNewBusinessListing`):** Submits via Cloud Function (which runs Brain Matcher, forwards validated `coordinates`, and writes `listingSubmissions`), then shows a 3-step **"What happens next?"** screen (45-day free trial + 20 free welcome SMS alerts).
5. **Admin Approval & Unified Pipeline:** Admin approves into either an existing directory (`directories/{dirId}.listings[]`) or as a standalone `niche_location` page (`businesses/{routeDirectory}__{slug}`), with `verified: true`, 45-day trial, 20 free welcome SMS alerts (`creditWelcomeSmsIfEligible`), auto Town-Center GPS fallback + Branded Cover Banner if missing, and initial AI Summary/FAQs/Blog. From that moment on, the owner uses the exact same `dashboard.html`, `edit-listing.html` (`?dir=__business__&id={businessId}` for standalone), `booking-setup.html` (`?dir=__business__&id={businessId}`), SMS Wallet, M-Pesa renewal, and Standing Gate.

QUICK SHARE & EXTERNAL SEO LINKING ENGINE (V2.9 / V3.0)
`dashboard.html` features a dedicated **`📤 Share & Link`** modal accessible from both **My Businesses** cards and **Page Health & Analytics** cards (`openShareModal`):
- **Live Main Page URL & Clean `#shop` Marketplace Link:** 1-tap copy of the canonical public listing URL (`https://kedirectory.co.ke/{dir}/{slug}/`), plus the clean direct Marketplace shop anchor (`https://kedirectory.co.ke/{dir}/{slug}/#shop`) when `bookingsEnabled === true` (Google ignores `#shop`, protecting one canonical URL per business with zero duplicate crawl budget).
- **Per-Product Share Link (`booking-setup.html`):** Every item row includes a 1-tap **`🔗 Copy Product Link`** button copying `https://kedirectory.co.ke/{dir}/{slug}/?item={item.id}#shop` (supporting directory listings, `niche_location` standalone pages, and legacy `/business/` pages), plus a top **`🔗 Copy #shop Link`** button.
- **Native Phone Share Sheet:** Uses `navigator.share` on mobile devices with fallback for direct system sharing (WhatsApp, Instagram, SMS, etc.), sharing `#shop` when enabled.
- **Google Maps & Google Business Profile Integration:** Provides 1-tap link copying and a clear 3-step walkthrough to paste the Kedirectory link into Google Business Profile under Website, Social profiles, or Menu/Order link — creating strong local SEO signals.
- **Social Media Quick Share:** 1-tap pre-filled share URLs for WhatsApp, Facebook, and X (Twitter) — highlighting prices, photos & 0% extra fees when `#shop` is enabled — plus a formatted bio snippet ready to paste into Instagram and TikTok profiles.
- **Website Backlink Button Snippet:** Generates keyword-rich HTML link code (`<a href="..." target="_blank" rel="noopener">Business Name — Niche in Town on Kedirectory</a>`) with zero `nofollow`, empowering business owners to create authoritative external backlinks from their own websites directly to their Kedirectory page. These external signals feed into Kedirectory's 3-way internal linking mesh to boost overall domain and page authority.

ZERO-COMMISSION MARKETPLACE, COMMERCE MODE & 3-WAY AI CATALOG IMPORTER (V3.0 — PHASE 6C)
`booking-setup.html` now powers both online retail **Orders** and service/room **Bookings** without changing underlying Firestore keys (`bookingItems`, `bookings`, `bookingPaymentConfig`, `bookingRulesConfig`) or touching `functions/booking-wallet.js`:
- **Per-Niche Commerce Mode Auto-Detection (`getNicheCommerceBlueprint`):** On load, checks `nicheFields/{nicheSlug}` for cached `commerceMode` (`'order' | 'booking' | 'both'`), `commerceLabels`, `bookingFormFields`, and `bookingCatalogTemplate`. If already present, uses cache with 0 AI calls; if missing (new or older niche), calls `getNicheCommerceBlueprint({ nicheSlug, nicheName, forceRegenerate: false })` once and saves permanently in Firestore.
- **Owner Commerce Mode Override (`saveListingCommerceMode`):** 3-pill selector (`🛍️ Order Products`, `📅 Book Services / Rooms`, `🛍️📅 Both Orders & Bookings`) marking the niche recommendation and saving explicit overrides directly on the listing or business doc (`targetType: 'listing' | 'business'`). Dynamically adapts all UI titles, toggle labels, step tabs, and preview button wording (`Order This` / `Book This` / `Order / Book`).
- **3-Way AI Magic Catalog Importer (`ownerBuildCatalogWithAI`):** Lets owners populate up to **50 items** in seconds via 3 tabs:
  1. **📷 Snap / Upload Photo:** JPG, PNG, or WebP menu/price board/POS screen photo (`<= 6 MB`, auto-optimized to sharp `2200px`/`1600px` JPEG only if oversized).
  2. **📄 Upload POS / CSV / TXT:** Reads `.csv` or `.txt` spreadsheet/POS export (`<= 1 MB`, trimmed to 28,000 chars).
  3. **📋 Paste WhatsApp / Text List:** Raw pasted price list or WhatsApp broadcast.
  Returns AI-extracted items with Kenyan KES prices, units, categories, and E-E-A-T buyer descriptions inside an **Interactive Preview & Edit Table** (Select/Deselect All, editable Name/Category/Price/Unit/Description, Delete row, `Add / Merge` vs `Replace existing list` radio toggle, capped at 50 items total) **before** saving via `saveListingBookingItems`.
- **1-Tap In Stock / Out of Stock Toggle (`item.available`):** Every configured item row shows `✅ In Stock` or `⏸️ Out of Stock` and toggles via `Mark Out of Stock` / `Mark In Stock` without deleting photos, descriptions, or item IDs.
- **Marketplace Photo Ranking Nudge:** Prominent Step 1 banner plus per-item `📷 Add photo to rank higher` indicator reminding owners that items with real product photos (1–3 per item) appear first on `kedirectory.co.ke/marketplace/`.

OWNER DASHBOARD PAGES (V2.2 / V2.5 / V2.6 / V2.7 / V2.8 / V2.9 / V3.0 / V3.1 / V3.3)
- `index.html` — Hardened Login / Registration / Forgot Password / Magic Link / Safe `?redirect=` (including `create-listing.html`) + PWA meta tags & `pwa.js`.
- `claim.html` — Claim submission supporting both `directories/{dirId}` and standalone `businesses` (`?dir=__business__&id={businessId}`), 45-day trial + 20 free SMS messaging, duplicate check & 3-step next-steps guide + PWA meta tags & `pwa.js`.
- `create-listing.html` — Self-creation minimal form with 45-day trial + 20 free welcome SMS alerts messaging, dynamic `nicheFields` dropdown + custom niche, ~200 Kenya Town → County auto-fill (`Hindi → Lamu County`), Google Maps Pin Extractor (`resolveMapLink` + local parser + 30s guide), live duplicate check (including `__business__`) & 3-step next-steps guide + PWA meta tags & `pwa.js`.
- `dashboard.html` — Command Center reading `directories`, `businesses` (`where('ownerUid', '==', uid)`), `claims`, `listingSubmissions`, `paymentRequests`, `wallets/{ownerUid}`, `walletTransactions`, `walletTopUpRequests`, `bookings`, `ownerNotifications`, and `ownerGetAnalytics` (+ PWA meta tags & `pwa.js`):
  - **Header Notification Bell & Drawer:** `#ownerAlertBellBtn` + live unread badge `#ownerAlertBadge` + slide-over `#ownerAlertsDrawer` powered by `ownerListNotifications` & `ownerMarkNotificationRead` (`trial_expiring`, `renewal_upcoming`, `subscription_expired`, `page_creation_failed`), 60s visibility polling, individual/bulk mark-read, and 1-tap `Pay / Renew` shortcut.
  - Live Standing Banner (`45-day` trial wording & fallback) + Zero-Wallet Order/Booking Alert Banner.
  - Dark **SMS Wallet Strip** (`SMS Wallet Balance`, `Est. SMS Alerts Left`, `SMS Sent This Month`, `+ Top Up Wallet`, `Statement →`) noting that new approved accounts start with **20 free welcome SMS alerts** and that listing page, online shop & AI Chat remain 100% free.
  - **4 Tabs** (horizontally scrollable on mobile; supports `?tab=` & `#hash` deep linking):
    1. **My Businesses:** `+ Create Business Page` CTA, pending claims & pending/rejected `listingSubmissions` status boxes, unified business cards across both directory listings and standalone `businesses` pages (`/{routeDirectory}/{slug}/` or `/business/{slug}/`), cover thumbnail, commerce-aware status badges (`🛍️ Shop ON` / `🛍️ Shop & Bookings ON` / `📅 Bookings ON`) & `X Shop Item(s)` count badge, live **Health / Views / Leads** mini pills (`hydrateListingMiniHealth`) linking to Analytics, dynamic **4-Step Setup Progress Checklist** (`1. Contacts & Hours → 2. Story & Info → 3. Business Photos → 4. Shop & Prices`) with progress bar and deep-links, smart `Continue Setup` CTA, **`📤 Share & Link`** modal CTA (clean `#shop` link), commerce-aware `🛍️ Shop & Prices` / `🛍️ Shop & Booking` button, `🌐 View Live Page ↗`, Standing/Draft/Payment badges, and **Pay Now / Renew** modal (`submitPaymentRequest`, defaulting to `KES 2,000 / year` unless customized via `annualPriceKES`).
    2. **Page Health & Analytics (`ownerGetAnalytics`, V2.8 / V3.0):** Mobile-friendly 7d/30d/90d period selector, 4 overview KPI cards (`Avg Page Health 0–100`, `Page Views`, `Customer Leads & Conversion %`, `Orders & Bookings & Confirmed KES`), inline SVG Daily Views & Leads chart with interactive tap/hover tooltips, Customer Contact Channels bar breakdown (`Phone Call Clicks`, `WhatsApp Clicks`, `Google Maps Pins`, `Order / Book Now Clicks`, `AI Chat Opens`, `Website & Social Clicks`), Orders & Bookings + SMS Wallet Health bar, and per-business **0–100 Page Health Score** cards with standing badge, 9-metric performance chips, **`📤 Share & Link`** shortcut, `🛍️ Shop / Booking` shortcut, **1-tap "Boost Your Score" checklist** (`+X pts` links), and clear ROI / Locked warning banner.
    3. **Orders & Bookings (`tabBookings`, V3.0):** Plain Kenyan wording across tabs/headings/empty states, live pending counter badge, filter pills, prominent **Delivery / Pickup badge** (`🚚` / `🏪`) and **Customer Area pill** (`📍 Area: ...`) auto-extracted by `extractOrderFulfillmentBadges()` from `formSchemaSnapshot` & `nicheAnswers` (without duplicating consumed pills), `Ordered / Selected Items` & `Est. Total KES`, payment choice & M-Pesa ref badges, `Rules Accepted` indicator, remaining dynamic niche answers, tap-to-call, `[Confirm]`, `[Decline]`, `[Mark Completed]` (`ownerRespondBooking`), order/booking-aware free `[WhatsApp Customer]` fallback, and low-wallet modal.
    4. **SMS Wallet & Statement:** Pending top-up badges + M-Pesa-style usage statement ledger (noting 20 free welcome SMS alerts for new approved owners) + **Top Up SMS Wallet** modal (`submitWalletTopUp` via M-Pesa `0741 986 556`, Steve Macharia).
  - Footer includes `Marketplace ↗` link (`https://kedirectory.co.ke/marketplace/`).
- `edit-listing.html` — 5-Step Guided Business Editor supporting both directory listings and standalone `businesses` documents (`?dir=__business__&id={businessId}`), `?step=1..5` deep links, clickable step tabs, `← Back` / `Next →`, quick `💾 Save Now`, `novalidate` + JS validation across hidden steps, and Pay to Unlock modal (defaulting to `KES 2,000 / year` unless customized via `annualPriceKES`) + PWA meta tags & `pwa.js`:
  - **Step 1: Contacts & Hours** — Business Name, Phone, WhatsApp, Operating Hours, Email, Website, Facebook/Instagram/X links.
  - **Step 2: Story & Info** — Short Business Summary + **Your Business Story** (`#bizOwnerStory`) with writing prompts.
  - **Step 3: Location & Details** — Written Directions, **Google Maps Pin Extractor** (`#bizMapsLink` + local URL parser `extractCoordsFromMapsUrl` + `resolveMapLink` Cloud Function + 30-second guide + `Lat/Lng` + map test), and **Specific Details for {Niche}** (`nicheFields/{nicheSlug}`, supporting `field.nicheSpecificKey || field.fieldName`, price & toggle fields excluded).
  - **Step 4: Photos** — Main Business Cover Photo (updates live immediately even when locked) and Categorized Photo Gallery with AI dynamic category chips (`getNicheGalleryCategories`). All uploads go through `uploadGalleryPhotoToImages` (never direct Storage).
  - **Step 5: Review & Save** — Live 5-item Review Checklist with `Edit` jump buttons, Read-Only Live AI Preview, Online Bookings toggle (`toggleListingBookings`) + shortcut to `booking-setup.html`, and final Save (Typo Check `sanitizeOwnerInput` → `runOwnerUpdatePipeline`).
- `booking-setup.html` — 4-Step Shop & Booking Page Builder supporting both directory listings and standalone `businesses` documents (`?dir=__business__&id={businessId}`), pinned `toggleListingBookings`, `🔗 Copy #shop Link` button, **Per-Niche Commerce Mode Auto-Detector & Owner Override** (`getNicheCommerceBlueprint` + `saveListingCommerceMode`) + PWA meta tags & `pwa.js`:
  - **Step 1: Products / Menu & Prices** — **3-Way AI Magic Catalog Importer** (`ownerBuildCatalogWithAI`: Photo OCR `<= 6MB`, POS `.csv`/`.txt`, or pasted WhatsApp text) + **Interactive Preview & Edit Table** (`Add / Merge` vs `Replace`, max 50 items), Marketplace Photo Ranking Nudge banner, Welcome Note (`bookingPageIntro`), AI Niche Starter (`bookingCatalogTemplate` 1-tap categories & sample items), manual Add/Edit item form (0–3 WebP photos via `uploadGalleryPhotoToImages`, max 50 items), and configured items list with **`🔗 Copy Product Link`** (`?item={id}#shop`), `✏️ Edit`, 1-tap **`Mark Out of Stock` / `Mark In Stock`** (`item.available`), and `Delete`.
  - **Step 2: Direct Payments** — Optional payment preferences (`acceptsPayOnArrival`, `acceptsPayAfterConfirm`, `acceptsPayBefore`) + Till, Paybill & Account, M-Pesa Phone, Account Name, Payment Note (zero Kedirectory commission; customer never forced to pay upfront).
  - **Step 3: Rules & Delivery** — Advance notice/dispatch time, service/delivery mode, cancellation/return policy, AI rule suggestion chips, and up to 12 custom rules (`bookingRulesConfig`).
  - **Step 4: Preview & Finish** — Real-time Live Customer Preview adapting CTA label (`Order This` / `Book This` / `Order / Book`), photos, payment details, rules, and AI checkout questions.
- `how-it-works.html` — Explains **Zero-Commission Local Marketplace / Online Shop** (`kedirectory.co.ke/marketplace/` + auto town hubs), **3-Way AI Magic Catalog Importer**, `#shop` & `?item={id}#shop` share links, photo ranking tip, **45-day free trial + 20 free welcome SMS alerts**, what locks vs stays live after Day 45, SEO & AI value, standard `KES 2,000 / year` M-Pesa payment (`0741 986 556`), and official support contact details (`0741 986 556` & `info@kedirectory.co.ke`). Pre-cached via Stale-While-Revalidate for zero-data offline reading.

NICHE FIELD SOURCE (V1.6 / V2.5 / V3.0)
`create-listing.html`, `edit-listing.html`, and `booking-setup.html` read niches and niche-specific fields (`nicheName`, `fields`, `commerceMode`, `commerceLabels`, `bookingFormFields`, `bookingCatalogTemplate`) purely from Firestore `nicheFields/{nicheSlug}`.

STANDING, PAYMENT & DRAFT FLOW (V1.7 — Phase A / V2.5 / V2.7 / V3.1)
Standing check (`getOwnerStandingDetails` / `getListingStanding`, matching Engine & Backend) applies identically to both claimed directory listings and standalone `businesses` pages:
- `actionsLocked === true` → Locked.
- `actionsLocked === false` → Unlocked unless `actionsUnlockedUntil` has expired (1 year after payment approval).
- `actionsLocked == null` → Trial date decides (`trialEndsAt` expired → Locked; otherwise active 45-day trial).
Pay Now / Early Payment: Available on ALL claimed/created listings via M-Pesa `0741 986 556` (Steve Macharia), defaulting to `KES 2,000 / year` unless overridden per listing by Admin (`annualPriceKES`).

ORDERS, BOOKINGS & SHARED SMS WALLET FLOW (V2.1 / V3.0 / V3.1)
- **One Shared Wallet Per Owner (`wallets/{ownerUid}`):** Covers all claimed and self-created listings (`smsPriceKES` default `1.00`; online shop, listing page & AI Chat remain 100% free). New approved accounts receive **20 free welcome SMS alerts** once per owner wallet (`creditWelcomeSmsIfEligible`, `welcomeSmsCredited: true`). Manual M-Pesa top-up (`submitWalletTopUp`).
- **Managing Orders & Bookings (`dashboard.html`):** Owner receives instant SMS from `TALK-SASA` on new orders/bookings (1 SMS deducted). Owner reviews **Delivery/Pickup badge**, **Customer Area pill**, customer's selected items & `Est. Total KES`, payment preference, M-Pesa code (if paid early), and `Rules Accepted` check, then clicks **`[Confirm]`** or **`[Decline]`** (`ownerRespondBooking`), sending an SMS to the customer (1 SMS deducted). Low-wallet modal offers top-up, free WhatsApp confirmation, or no-SMS update.

GALLERY & MAIN PHOTO (V1.8 — Phase B)
All photo uploads go through `uploadGalleryPhotoToImages` Cloud Function to the second Firebase project (`kedirectory-images.firebasestorage.app`, `1400px` WebP, 8 MB limit, AI alt text). Owner Dashboard does NOT load `firebase-storage` and does NOT write to the main Storage bucket.
- Main Business Photo (Cover): Instant preview, applies **live** immediately even when locked (`runOwnerUpdatePipeline`).
- Categorized Photo Gallery: AI category chips, multi-select upload per category, editable alt text. When locked, saves into `listing.draft.gallery`.

OWNER STORY — E-E-A-T AUTOMATIC AI CHAIN (V1.9 — Phase C)
`edit-listing.html` provides **"Your Business Story"** (`#bizOwnerStory`) inside Step 2. When saved, `applyOwnerUpdateAndAI` automatically runs **Step 0 (`cleanOwnerStoryWithAI`)** first, then chains **Summary → FAQs → Blog** (up to 5/month quota). `ownerStory` feeds AI content and Chat Assistant behind the scenes and is never printed raw.

THE OWNER EDIT PIPELINE & DATA BOUNDARIES (V1.9.1 / V2.3 / V2.5 / V2.6 / V2.8 / V2.9 / V3.0)
When an owner clicks Save in `edit-listing.html`:
Typo Check (`sanitizeOwnerInput`) → Smart AI Orchestrator (`runOwnerUpdatePipeline`) enforces strict server-side field allowlist (`sanitizeOwnerUpdatePayload`) and handles Draft Mode vs Live Path across both `directories` and `businesses` docs.
Shop/Booking catalog items (`bookingItems`, max 50), welcome intro, direct payment setup (`bookingPaymentConfig`), and rules (`bookingRulesConfig`) save via `saveListingBookingItems`.
AI catalog importing runs strictly via `ownerBuildCatalogWithAI` (`15/hr` rate limit, previewed before save).
Per-niche commerce blueprints load/cache via `getNicheCommerceBlueprint`; explicit owner overrides save via `saveListingCommerceMode`.
Strict Mutation Boundary (Verified V2.3–V3.0):
- Owner Dashboard writes **ZERO** direct changes to `directories`, `businesses`, `listingSubmissions`, `wallets`, `walletTransactions`, `bookings`, `paymentRequests`, `walletTopUpRequests`, `ownerNotifications`, `analyticsTotals`, `analyticsDaily`, or Firebase Storage.
- `create-listing.html` submits strictly through `submitNewBusinessListing` Cloud Function (`listingSubmissions` rules enforce `allow create: if false;`), and uses `resolveMapLink` for short Google Maps links.
- `dashboard.html` reads and marks owner alerts via `ownerListNotifications` and `ownerMarkNotificationRead`, and loads Page Health & visitor analytics strictly via `ownerGetAnalytics` (preserving pre-claim historical page views and leads).
- The ONLY direct Firestore write from Owner Dashboard is `claim.html` creating a `claims` doc, which `firestore.rules` strictly locks to `ownerUid == request.auth.uid`, `status == 'pending'`, exact 7-key schema, email match, and string size caps.

OWNER CAN EDIT
Business Name, Commerce Mode Override (`order` | `booking` | `both`), Shop/Bookings Toggle, Shop/Booking Catalog (up to 50 items, prices, availability/stock, 0–3 photos), Direct Payment Details, Delivery/Booking Rules & Conditions, Main Business Photo (Cover), Phone, WhatsApp, Email, Website, Social Links, Short Description, Written Directions, Hours, Owner Story, Niche-Specific Details, Coordinates, and Categorized Photo Gallery.

OWNER CANNOT EDIT
AI Summary, FAQs, Blog Article, AI Booking Form Fields (`nicheFields/{nicheSlug}.bookingFormFields`), customer name/phone on orders/bookings, wallet balance/ledger (`wallets`, `walletTransactions`), analytics counters (`analyticsTotals`, `analyticsDaily`), directory location, URL slug, `routeDirectory`, `verified`, `ownerUid`, `coOwnerUids`, `actionsLocked`, `actionsUnlockedUntil`, `trialEndsAt`, `annualPriceKES`, `directoryPosition`, `aiUpdateCount`, `paymentHistory`.

LOCATION CLARITY (V1.4 / V2.5 / V2.6)
All AI content prompts and self-creation submissions enforce the rule: "If the location name is 'Hindi', it refers to the town of Hindi in Lamu County, Kenya. ALWAYS write in English." `create-listing.html` also includes `lookupKenyaCounty` (~200 Kenyan towns/estates) automatically populating `Lamu County` for Hindi.

AI QUOTA TRACKING
5 AI runs/month per listing (resets 1st of next month). Gallery, Main Photo, manual catalog items, payments, rules, stock toggles, and sharing actions do NOT use AI quota. (`ownerBuildCatalogWithAI` has its own dedicated `15/hr` owner rate limit.)

FOLDER STRUCTURE
owner-dashboard/
├── manifest.webmanifest — KE Owner PWA manifest (`#ea580c`, `start_url: '/dashboard.html'`)
├── sw.js — Network-First Service Worker (`ke-owner-shell-v1`, Stale-While-Revalidate for `how-it-works.html`, offline fallback HTML, bypasses Firebase/Cloud Functions/APIs)
├── pwa.js — Owner PWA manager (SW registration, prominent orange/navy `< 1 MB` install bar, calm amber offline banner, button pause, reconnect toast)
├── icons/ — Branded PNG app icon set (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`)
├── index.html — Hardened Login / Registration / Forgot Password / Magic Link / Safe Redirect + PWA tags & `pwa.js`
├── dashboard.html — Branded Command Center + PWA tags & `pwa.js`: Header Notification Bell & Drawer (`ownerListNotifications`/`ownerMarkNotificationRead`), Pending claims & submissions, `+ Create Business Page` CTA, 4-step Setup Progress Checklist, Quick Share & Link My Page modal (`openShareModal` w/ clean `#shop` link), Live Health/Views/Leads mini pills, Page Health & Analytics tab (`ownerGetAnalytics`, SVG chart, 0–100 Health Score + 1-tap fixes, ROI), SMS Wallet strip (noting 20 free welcome SMS alerts), Orders & Bookings tab (Delivery/Pickup & Customer Area badges), Wallet & Statement tab, Pay Now (default `KES 2,000 / year`, 45-day trial standing/fallback) & Top Up modals, Marketplace footer link
├── claim.html — Branded Claim submission page + PWA tags & `pwa.js` supporting both `directories` & standalone `__business__` docs, 45-day trial + 20 free SMS messaging, duplicate check & 3-step next-steps guide
├── create-listing.html — Branded Self-Creation submission page + PWA tags & `pwa.js` with 45-day trial + 20 free SMS messaging, dynamic `nicheFields`, ~200 Kenya Town → County auto-fill (`Hindi → Lamu County`), Google Maps Pin Extractor (`resolveMapLink` + local parser + 30s guide), live duplicate check (including `__business__`) & 3-step next-steps guide
├── edit-listing.html — Branded 5-Step Guided Business Editor + PWA tags & `pwa.js` (`Contacts & Hours → Story & Info → Location & Details` with Google Maps Pin Extractor `→ Photos → Review & Save`) for both `directories` & `businesses`, plus Pay to Unlock modal (default `KES 2,000 / year`)
├── booking-setup.html — Branded 4-Step Shop & Booking Page Builder + PWA tags & `pwa.js` (`getNicheCommerceBlueprint`, `saveListingCommerceMode`, 3-Way AI Magic Catalog Importer `ownerBuildCatalogWithAI` + Preview & Edit Table, photo ranking nudge, In Stock/Out of Stock toggle, `?item={id}#shop` Copy Product Link, `#shop` Copy button, max 50 items, Direct Payments, Rules & Delivery, Live Preview)
├── how-it-works.html — Branded Owner guide + PWA tags & `pwa.js` (Zero-Commission Marketplace, 3-Way AI Catalog Importer, `#shop` links, photo ranking tip, 45-day free trial + 20 free welcome SMS alerts, standard `KES 2,000 / year` M-Pesa payment details; cached offline via Stale-While-Revalidate)
├── robots.txt — Blocks search engine crawlers (`Disallow: /`)
├── firebase.json — Hosting config with strict CSP (incl. `manifest-src 'self'; worker-src 'self';`), `X-Robots-Tag: noindex, nofollow`, `COOP: same-origin`, `*.md` ignore, `/sw.js` + HTML/JS/CSS no-cache, and `/manifest.webmanifest` content-type
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file (V3.3)

DEPLOY / PUBLISH
Publish with `firebase deploy --only hosting` from `owner-dashboard` (use `set NODE_OPTIONS=--dns-result-order=ipv4first` if network drops). Hard-refresh (`Ctrl+F5`) after deploy.

CONTACT
WhatsApp: 0741 986 556
Email: info@kedirectory.co.ke