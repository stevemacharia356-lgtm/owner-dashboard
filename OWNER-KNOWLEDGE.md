# KNOWLEDGE.md — KEDIRECTORY OWNER DASHBOARD V1.5 (CURRENT STATE)

PROJECT OVERVIEW
A dedicated web app for Business Owners to claim their listings on Kedirectory, view their page, and manage their presence.
Deployed to owners.kedirectory.co.ke (Firebase Hosting target: owner-dashboard-d723e).

STACK
Vanilla HTML/CSS/JS + Firebase SDK (Auth, Firestore, Storage, Functions) + Firebase Hosting.
Firebase compat version here is 9.23.0 (the Admin repo is 10.12.0). Drift logged, NOT unified — bumping risks other owner pages. The storage-compat script + `firebase.storage()` handle remain loaded in `edit-listing.html` but are UNUSED by the gallery now (uploads are callable/server-side); left in place, zero risk.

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
Ownership: The Cloud Function injects the owner's `uid` into the listing's `ownerUid`, sets `verified: true`, starts the 14-day trial (`trialStartedAt`, `trialEndsAt`), and initializes `aiUpdateCount: 0`.

OWNER DASHBOARD PAGES
`index.html` (Login/Register): Email/Password + Magic Link.
`claim.html` (Claim Form): Fetches listing from URL params. Checks if already claimed. Submits claim to Firestore.
`dashboard.html` (My Listings): Fetches all directories, finds listings where `ownerUid === currentUser.uid`. Shows trial status. If none, tells them to claim on the main site.
`edit-listing.html` (Editor): Full form to edit Name, Phone, WhatsApp, Email, Website, Hours, Social Links, Description, Directions, Niche-Specific Fields, Gallery, Thumbnail.

NICHE FIELD SOURCE (V1.4)
`edit-listing.html` reads niche-specific fields purely from Firestore `nicheFields/{nicheSlug}`. There are no hardcoded field arrays in the Owner Dashboard.
Niche extraction order: `dirData.nicheSlug`, then `dirData.niche`, then `dirData.directory`, then `dirData.slug`, then the URL `dir` param — lowercased and trimmed. The value is used intact; it is never split on '-' and never stripped of hyphens, so multi-word niche ids resolve correctly.

THE OWNER EDIT PIPELINE (V1.4)
When an owner edits a listing and clicks Save:
Typo Check: `sanitizeOwnerInput` Cloud Function, payload `{ listingId, directoryId, fields }`. Modal appears: "We found X typos. Accept corrections?" Response shape `{ hasIssues, corrected, issues }`.
Single Write: The browser does NOT write Firestore directly. It sends `{ directoryId, listingId, newData }` to `runOwnerUpdatePipeline`, which performs the one authoritative save via Admin SDK.
AI Pipeline (inside the same function):
Compares old vs new data.
If `name`, `summary`, `phone`, `whatsapp`, `directions`, `hours`, or `nicheSpecific` changed → regenerates Summary → FAQs → Blog.
If only `email`, `website`, `socialLinks` changed → no AI runs (they don't affect text content).
`gallery` is a NON-AI field: it rides in `newData` and is saved, but never triggers AI regeneration.
Enforces 5/month quota per listing (resets 1st of month).
Admin can override the quota.
Publish: Changes appear on public site within 6 hours (or immediately if Admin triggers build).
Save confirmation: on success the page alerts and redirects to `dashboard.html` after ~3s. THAT redirect is the proof the database write finished. Navigating away before it loses the in-DOM gallery (upload ≠ save).

PHOTO GALLERY (V1.5 — rebuilt 2026-12-06)
Per-category blocks in `edit-listing.html`. Each block = a category name input + a "📷 Select Photos" button (multi-select file picker, `accept="image/*"`, `multiple`) + a live status line + removable thumbnails. The old free-text "Image URL" field is GONE.
For each chosen file, in order: client-side compress (800px wide / JPEG 0.7) → base64-encode the compressed blob → ONE callable round-trip to `uploadOwnerGalleryPhoto`. The callable (server-side) verifies ownership, generates alt text via the existing `callAI` image recipe, writes the bytes via the ADMIN SDK to `owners/{uid}/galleries/{slug}/…` on bucket `directory-engine-7a41f.firebasestorage.app`, and returns `{url, altText}`. The thumbnail is appended carrying that url + alt.
Saved shape is NESTED, exactly what the Engine reads: `[{ category, photos:[{ src, alt }] }]`. `getGalleryData()` writes only that shape (a category is kept only if it has a name AND ≥1 photo). `populateGallery()` reads nested and tolerates a stray legacy flat `{category,url}` just in case. This closes the owner-vs-Engine shape disagreement that previously crashed builds (`cat.photos.map(...)` was getting `undefined`).
Uploads do NOT use the client Storage SDK at all. Therefore the storage rule branch `owners/{userId}/{allPaths}` is NOT exercised by the current owner gallery path.
Verified working this session: status "1 photo(s) added", no `storage/unauthorized`, no `listingId and directoryId are required`; alt generated correctly server-side; the nested entry persists to Firestore (thumbnails survived a save → leave → reopen cycle on the Maleo edit page).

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
Photo Gallery (categorized structure — Bedroom, Bathroom, Exterior, etc.) — multi-select upload via the `uploadOwnerGalleryPhoto` callable; each photo compressed, alt-generated and uploaded automatically; photos removable per thumbnail; no manual URL entry
Thumbnail Photo

OWNER CANNOT EDIT
AI Summary (auto-generated, read-only preview)
FAQs (auto-generated, read-only preview)
Blog Article (auto-generated, read-only preview)
Photo Alt Text (auto-generated by the callable)
Directory location (County, Sub-county, Exact Location)
URL slug
`verified` status
`ownerUid`
`aiUpdateCount` / `aiUpdateResetAt`

LOCATION CLARITY (V1.4)
All AI content prompts carry the rule: "If the location name is 'Hindi', it refers to the town of Hindi in Lamu County, Kenya. ALWAYS write in English." Stored content only changes language when the AI re-runs for that listing (an owner save or an admin regeneration).

SECURITY & RULES
Firestore Rules: Owners can `create` claims. Owners can `read` their own claims. Only Admin can `update` or `delete` claims. Owners can only `update` the `listings` array of a directory (and only for their own listing).
Storage Rules: the file still declares `owners/{userId}/{allPaths}` direct-UID write, but the owner gallery no longer performs client Storage writes (it uploads through the `uploadOwnerGalleryPhoto` callable, whose Admin-SDK write bypasses Storage rules entirely). So that rule branch is not exercised by the current gallery path.
Cloud Function Guards: Every owner-callable AI function verifies `ownerUid` before running.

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
├── dashboard.html — My Listings
├── claim.html — Claim submission page
├── edit-listing.html — Edit Business Details; Firestore-only niche fields; authoritative nicheSlug; single-write save flow; V1.5 multi-select gallery via callable
├── firebase.json — Hosting config
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file

DEPLOY / PUBLISH (read this before assuming a change is live)
This repo's `firebase.json` is HOSTING-ONLY: `{ "hosting": { "site": "owner-dashboard-d723e", "public": ".", "ignore":[…], "headers":[ no-cache on `*.js`/`*.css` ONLY ] } }`.
Consequences:
- Publish with `firebase deploy --only hosting` from the `owner-dashboard` folder. A `git push` alone does NOT publish this site (no GitHub Pages / CNAME / Actions deploy here, unlike the Engine).
- The no-cache header does NOT cover `edit-listing.html`'s inline `<script>`, so after a hosting deploy you MUST hard-refresh (Ctrl+F5) or the browser serves the cached old HTML and you'll wrongly conclude the deploy failed.
- There is no storage block here (no client storage writes to deploy rules from this repo).

OPEN / UNVERIFIED (observed facts; no cause determined)
Stored owner-gallery IMAGES do not display in the browser even though the write side (`uploadOwnerGalleryPhoto`) succeeded and produced a real URL + real alt, and the nested entry is confirmed persisted in Firestore:
- Opening a saved photo's `src` URL directly in a browser tab returns the body `{"detail":"Internal server error"}`.
- An in-page `fetch(src)` of the same URL returns HTTP 403.
- Reproduces on the laptop AND on a phone using mobile data (Wi-Fi off).
- mephi lightbox shows only the alt caption over a blank/black area; the New Joy `room(1 photos)` thumbnail is a broken-image icon.
The WRITE path is proven good; the READ/display of the resulting URL fails. Cause not determined; OPEN. (Same symptom recorded in the Engine and Admin docs; do not assume it is owner-code.)
Maleo Grill: owner added photos and the owner dashboard shows them, but the public Maleo page renders NO gallery section; whether Maleo's stored `gallery` is empty vs populated-but-not-rendering was never captured this session. Untreated.
External fetch of `kedirectory.co.ke` returned the real homepage ("Find Trusted Businesses Across Kenya"), so the public domain serves correctly to an outside viewer; only the storage image host returns the fake body above. Recorded as a fact, no cause.
From the user's browser, `api.deepseek.com/chat/completions` returned a Chinese spam/QR mirror (`luoli001.com`, `github.com/luoli001/luoli`, `luoli001@gmail.com`) instead of a JSON API response; the SAME endpoint called server-side inside Cloud Functions (alt/summary/FAQ) returned valid AI output. Observed divergence; cause not determined; OPEN. The facebook/instagram/twitter/wa.me pages in the session dump are a crawler hitting the form's PLACEHOLDER social URLs — noise, not real owner pages.

CONTACT
WhatsApp: 0741 986 556
Email: stevehungi356@gmail.com