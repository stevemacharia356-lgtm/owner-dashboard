# KNOWLEDGE.md — KEDIRECTORY OWNER DASHBOARD V1.7 (CURRENT STATE)

PROJECT OVERVIEW
A dedicated web app for Business Owners to claim their listings on Kedirectory, view their page, and manage their presence.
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

THE CLAIM WORKFLOW
Public Site: Owner sees their business on `kedirectory.co.ke` and clicks the orange "Claim this business" button.
Redirect: Sent to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
Submission: They log in and submit the claim. A doc is created in `claims` collection with `status: "pending"`.
Admin Approval: Admin reviews in Admin Dashboard and clicks "Approve". Triggers `adminApproveClaim` Cloud Function.
Ownership: The Cloud Function injects the owner's `uid` into the listing's `ownerUid`, sets `verified: true`, starts the 14-day trial (`trialStartedAt`, `trialEndsAt`), sets `actionsLocked: null` (so Day 15 auto-locks unless paid), and initializes `aiUpdateCount: 0`.

OWNER DASHBOARD PAGES
`index.html` (Login/Register): Email/Password + Magic Link.
`claim.html` (Claim Form): Fetches listing from URL params. Checks if already claimed. Submits claim to Firestore.
`dashboard.html` (My Listings): Fetches directories + owner's `paymentRequests` (loads `firebase-functions-compat.js` 9.23.0). Shows live Standing Banner (Active / Trial days remaining / Red Locked Banner with draft count), listing cards with Position, Standing badges, Draft & Payment status badges, **Pay Now / Renew** buttons (visible on all claimed listings, even during active 14-day trial), **Pay for Annual Subscription** modal (`submitPaymentRequest`), and header link to `how-it-works.html`.
`edit-listing.html` (Editor): Full form to edit Name, Phone, WhatsApp, Email, Website, Hours, Social Links, Description, Directions, Niche-Specific Fields, Coordinates (Lat/Lng). Displays Standing Banner + **Pay Now / Pay to Unlock** modal on all claimed listings. Supports Draft Mode when locked (pre-fills from `listing.draft`, saves to draft without altering live fields or spending AI quota). Gallery feature REMOVED 2026-12-07 (scheduled for Phase B).
`how-it-works.html` (Guide — NEW in V1.7): Explains the 14-day free trial, what locks vs. what stays live on Google/kedirectory.co.ke, SEO & AI value, how to pay via M-Pesa (`0741 986 556`, Steve Macharia), and support contact details.

NICHE FIELD SOURCE (V1.6)
`edit-listing.html` reads niche-specific fields purely from Firestore `nicheFields/{nicheSlug}`. There are no hardcoded field arrays in the Owner Dashboard.
Niche extraction order: `dirData.nicheSlug`, then `dirData.niche`, then `dirData.directory`, then `dirData.slug`, then the URL `dir` param — lowercased and trimmed. The value is used intact; never split on '-' or stripped of hyphens.

STANDING, PAYMENT & DRAFT FLOW (V1.7 — Phase A)
Standing check (`isListingLockedClient` / `getListingStanding`, matching Engine & Backend):
- `actionsLocked === true` → Locked (force-locked by Admin).
- `actionsLocked === false` → Unlocked unless `actionsUnlockedUntil` has expired (1 year after payment approval).
- `actionsLocked == null` → Trial date decides (`trialEndsAt` expired → Locked; otherwise active 14-day trial).
Pay Now / Early Payment:
- **Pay Now** is available on ALL claimed listings — locked, in active 14-day trial, or active paid renewal.
- Payment modal displays the listing's `annualPriceKES` (default `5000`), M-Pesa number `0741 986 556` with Copy button, Business/Account Name `Steve Macharia`, optional M-Pesa confirmation code input, and **I have paid — notify Kedirectory** button calling `submitPaymentRequest`.
- Creates a `pending` doc in `paymentRequests` collection. When Admin approves (`approvePayment`), any pending draft goes live through the full AI pipeline, `draft` clears, `actionsLocked` becomes `false`, and `actionsUnlockedUntil` is set to +1 year. If rejected (`rejectPayment`), `listing.draft` stays intact.

THE OWNER EDIT PIPELINE (V1.7)
When an owner edits a listing and clicks Save:
Typo Check: `sanitizeOwnerInput` Cloud Function, payload `{ listingId, directoryId, fields }`. Modal appears: "We found X typos. Accept corrections?" Response shape `{ hasIssues, corrected, issues }` (`pendingCorrections = result.data` fixed in V1.7 so Apply Corrections updates the form values).
Single Write: The browser does NOT write Firestore directly. It sends `{ directoryId, listingId, newData }` to `runOwnerUpdatePipeline`, which performs the one authoritative save via Admin SDK.
Draft vs. Live Path (inside `runOwnerUpdatePipeline`):
- If listing is **locked**: saves edits into `listing.draft` (increments `editCount`, records `editedAt`), leaves live fields untouched, skips AI, and returns `{ savedAsDraft: true }`. On `edit-listing.html`, owner sees `"Changes saved as draft! They will publish automatically when payment is approved."`
- If listing is **unlocked** (in trial or paid): syncs `phoneDisplay` if `phone` changed without `phoneDisplay`, merges live fields, checks `aiTriggerFields` (`name`, `summary`, `phone`, `phoneDisplay`, `whatsapp`, `directions`, `hours`, `nicheSpecific`), runs Summary → FAQs → Blog (up to 5/month quota), and returns `{ savedAsDraft: false }`.
Publish: Live changes appear on public site within 6 hours (or immediately if Admin triggers build).
Save confirmation: on success the page alerts and redirects to `dashboard.html` after ~3s. THAT redirect is the proof the database write finished.

OWNER CAN EDIT
Business Name
Phone Number
WhatsApp Number
Email
Website
Social Links (Facebook, Instagram, Twitter)
Short Description (raw text — this feeds the AI; the public site displays the AI-generated summary, not this raw text)
Written Directions
Operating Hours
Niche-Specific Details (loaded from `nicheFields/{nicheSlug}`)
Coordinates (Latitude, Longitude) — with "Preview on Google Maps" button

OWNER CANNOT EDIT
AI Summary (auto-generated, read-only preview)
FAQs (auto-generated, read-only preview)
Blog Article (auto-generated, read-only preview)
Directory location (County, Sub-county, Exact Location)
URL slug
`verified` status
`ownerUid`
`annualPriceKES` / `directoryPosition` (Admin-controlled)
`aiUpdateCount` / `aiUpdateResetAt`

LOCATION CLARITY (V1.4)
All AI content prompts carry the rule: "If the location name is 'Hindi', it refers to the town of Hindi in Lamu County, Kenya. ALWAYS write in English." Stored content only changes language when the AI re-runs for that listing.

GALLERY REMOVAL (V1.6 - 2026-12-07)
The entire owner gallery feature has been REMOVED from the Owner Dashboard:
- Gallery UI section removed from `edit-listing.html`.
- The `compressImage`, `fileToBase64`, `appendThumb`, `addGalleryCategory`, `handlePhotoSelection`, `getGalleryData`, `populateGallery` functions removed.
- The `gallery: galleryValues` line removed from `handleSave`.
- The `gallery: data.gallery` line removed from `executeSaveAndAIPipeline`.
- The `uploadOwnerGalleryPhoto` Cloud Function permanently deleted from Firebase.
Reason: Firebase Storage 403 reads on `firebasestorage.app` bucket could not be resolved even after IAM policy + `predefinedAcl` + `makePublic()` attempts. Simplified system by removing the feature entirely. (Scheduled to return in Phase B via a second Firebase project.)

SECURITY & RULES
Firestore Rules: Owners can `create` claims. Owners can `read` their own claims and their own `paymentRequests`. Only Admin can `update` or `delete` claims or `paymentRequests`. `paymentRequests` has `allow create: if false` (created only via `submitPaymentRequest` Admin SDK). Owners can only `update` the `listings` array of a directory (and only via `runOwnerUpdatePipeline` Admin SDK in the UI).
Storage Rules: public read on all files. Owner gallery path `owners/{userId}/{allPaths}` is now dead code (no owner uploads exist anymore).
Cloud Function Guards: Every owner-callable AI/payment function verifies `ownerUid` before running.

AI QUOTA TRACKING
Fields on each listing:
`aiUpdateCount: 0` (increments on each AI run)
`aiUpdateResetAt: "2026-01-01T00:00:00Z"` (resets on 1st of next month)
`lastAiUpdateAt: null`
`aiUpdateHistory: []`
When `aiUpdateCount >= 5` AND current date < `aiUpdateResetAt`:
Data still saves.
AI does NOT run.
Owner sees: "Data saved. AI content will update next month."
Admin can override from Admin Dashboard.

FOLDER STRUCTURE

owner-dashboard/
├── index.html — Login / Registration
├── dashboard.html — My Listings, live Standing Banner, Draft/Payment badges, Pay Now modal
├── claim.html — Claim submission page
├── edit-listing.html — Edit Business Details; Firestore-only niche fields; authoritative nicheSlug; Draft Mode + Pay to Unlock modal; no gallery
├── how-it-works.html — Owner guide (14-day trial, locking rules, SEO/AI value, M-Pesa payment steps)
├── firebase.json — Hosting config
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file


DEPLOY / PUBLISH (read this before assuming a change is live)
This repo's `firebase.json` is HOSTING-ONLY: `{ "hosting": { "site": "owner-dashboard-d723e", "public": ".", "ignore":[…], "headers":[ no-cache on `*.js`/`*.css` ONLY ] } }`.
Consequences:
- Publish with `firebase deploy --only hosting` from the `owner-dashboard` folder. A `git push` alone does NOT publish this site (no GitHub Pages / CNAME / Actions deploy here, unlike the Engine).
- The no-cache header does NOT cover `edit-listing.html` or `dashboard.html` inline `<script>`, so after a hosting deploy you MUST hard-refresh (Ctrl+F5) or the browser serves the cached old HTML and you'll wrongly conclude the deploy failed.
- There is no storage block here (no client storage writes to deploy rules from this repo).

OPEN / UNVERIFIED (observed facts; no cause determined)
From the user's browser, `api.deepseek.com/chat/completions` returned a Chinese spam/QR mirror instead of a JSON API response; the SAME endpoint called server-side inside Cloud Functions returned valid AI output. Observed divergence; cause not determined; OPEN.

CONTACT
WhatsApp: 0741 986 556
Email: stevehungi356@gmail.com