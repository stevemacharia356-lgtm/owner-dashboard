# KNOWLEDGE.md — KEDIRECTORY OWNER DASHBOARD V1.3 (COMPLETE)

## PROJECT OVERVIEW
A dedicated web app for Business Owners to claim their listings on Kedirectory, view their page, and manage their presence.
Deployed to owners.kedirectory.co.ke (Firebase Hosting target: owner-dashboard-d723e).

## STACK
Vanilla HTML/CSS/JS + Firebase SDK (Auth, Firestore, Storage, Functions) + Firebase Hosting.

## LIVE DOMAIN
owners.kedirectory.co.ke
Fallback URL: owner-dashboard-d723e.web.app

## AUTHENTICATION
- Firebase Auth (Email/Password + Magic Link).
- Registration is open to anyone, but they cannot see or edit anything until they successfully claim a listing and it is approved by the Admin.

## THE CLAIM WORKFLOW
1. **Public Site:** Owner sees their business on `kedirectory.co.ke` and clicks the orange "Claim this business" button.
2. **Redirect:** Sent to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
3. **Submission:** They log in and submit the claim. A doc is created in `claims` collection with `status: "pending"`.
4. **Admin Approval:** Admin reviews in Admin Dashboard and clicks "Approve". Triggers `adminApproveClaim` Cloud Function.
5. **Ownership:** The Cloud Function injects the owner's `uid` into the listing's `ownerUid`, sets `verified: true`, starts the 14-day trial (`trialStartedAt`, `trialEndsAt`), and initializes `aiUpdateCount: 0`.

## OWNER DASHBOARD PAGES
1. **`index.html` (Login/Register):** Email/Password + Magic Link.
2. **`claim.html` (Claim Form):** Fetches listing from URL params. Checks if already claimed. Submits claim to Firestore.
3. **`dashboard.html` (My Listings):** Fetches all directories, finds listings where `ownerUid === currentUser.uid`. Shows trial status. If none, tells them to claim on the main site.
4. **`edit-listing.html` (Editor):** Full form to edit Name, Phone, WhatsApp, Email, Website, Hours, Social Links, Description, Directions, Niche-Specific Fields, Gallery, Thumbnail.

## THE OWNER EDIT PIPELINE (V1.3 - NEW)
When an owner edits a listing and clicks Save:

1. **Typo Check:** `sanitizeOwnerInput` Cloud Function checks text fields for typos. Modal appears: "We found X typos. Accept corrections?"
2. **Save Data:** Data is saved to Firestore immediately.
3. **AI Pipeline:** `runOwnerUpdatePipeline` Cloud Function runs in background:
   - Compares old vs new data.
   - If `name`, `summary`, `phone`, `whatsapp`, `directions`, `hours`, or `nicheSpecific` changed → regenerates Summary → FAQs → Blog.
   - If only `email`, `website`, `socialLinks` changed → no AI runs (they don't affect text content).
   - Enforces 5/month quota per listing (resets 1st of month).
   - Admin can override the quota.
4. **Publish:** Changes appear on public site within 6 hours (or immediately if Admin triggers build).

## OWNER CAN EDIT
- Business Name
- Phone Number
- WhatsApp Number
- Email
- Website
- Social Links (Facebook, Instagram, Twitter)
- Short Description (raw text)
- Written Directions
- Operating Hours
- Niche-Specific Details (Number of Rooms, Amenities, etc. — loaded from `nicheFields/{nicheSlug}`)
- Photo Gallery (categorized structure — Bedroom, Bathroom, Exterior, etc.)
- Thumbnail Photo

## OWNER CANNOT EDIT
- AI Summary (auto-generated, read-only preview)
- FAQs (auto-generated, read-only preview)
- Blog Article (auto-generated, read-only preview)
- Photo Alt Text (auto-generated)
- Directory location (County, Sub-county, Exact Location)
- URL slug
- `verified` status
- `ownerUid`
- `aiUpdateCount` / `aiUpdateResetAt`

## SECURITY & RULES
- **Firestore Rules:** Owners can `create` claims. Owners can `read` their own claims. Only Admin can `update` or `delete` claims. Owners can only `update` the `listings` array of a directory (and only for their own listing).
- **Storage Rules:** Owners can only write to their own folder: `owners/{uid}/`.
- **Cloud Function Guards:** Every owner-callable AI function verifies `ownerUid` before running.

## AI QUOTA TRACKING
- Fields on each listing:
  - `aiUpdateCount: 0` (increments on each AI run)
  - `aiUpdateResetAt: "2026-01-01T00:00:00Z"` (resets on 1st of next month)
  - `lastAiUpdateAt: null`
  - `aiUpdateHistory: []`
- When `aiUpdateCount >= 5` AND current date < `aiUpdateResetAt`:
  - Data still saves.
  - AI does NOT run.
  - Owner sees: "Data saved. AI content will update next month."
- Admin can override from Admin Dashboard.

## FOLDER STRUCTURE
owner-dashboard/
├── index.html — Login / Registration
├── dashboard.html — My Listings
├── claim.html — Claim submission page
├── edit-listing.html — Edit Business Details
├── firebase.json — Hosting config
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file