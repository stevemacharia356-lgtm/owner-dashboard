# KNOWLEDGE.md — KEDIRECTORY OWNER DASHBOARD V1.1 (COMPLETE)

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
1. **Public Site:** The owner sees their business on `kedirectory.co.ke` and clicks the "Claim this business" button.
2. **Redirect:** They are sent to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
3. **Submission:** They log in, and submit the claim. This creates a document in the `claims` collection with `status: "pending"`.
4. **Admin Approval:** The Admin reviews the claim in the Admin Dashboard "Claims" tab and clicks "Approve".
5. **Ownership:** The Admin's approval process injects the owner's `uid` into the listing's `ownerUid` field and sets `verified: true`.

## CURRENT OWNER DASHBOARD PAGES
1. **`index.html` (Login/Register):** Clean, modern UI. Handles Email/Password and Magic Links.
2. **`claim.html` (Claim Form):** Fetches the listing details from the URL parameters. Checks if it's already claimed. Submits the claim request to Firestore.
3. **`dashboard.html` (My Listings):** Fetches ALL directories, searches through every listing, and only displays listings where `listing.ownerUid === currentUser.uid`.
4. **`edit-listing.html` (Editor):** Allows owners to edit their Name, Phone, WhatsApp, Description, and Directions. It locks the Directory ID and Listing ID so they cannot break the URL structure.

## CURRENT SECURITY & RULES
- **Firestore Rules:** Owners can `create` claims. Owners can `read` their own claims. Only Admin can `update` or `delete` claims. Owners can only `update` the `listings` array of a directory (and only for their own listing).
- **Cloud Functions:** The `triggerPublish`, `rebuildSemanticIndex`, and `migrateAddOwnerFields` functions are locked to the Admin UID. The AI functions have an `ownerUid` guard to prevent owners from generating content for listings they don't own.

## FOLDER STRUCTURE
owner-dashboard/
├── index.html — Login / Registration
├── dashboard.html — My Listings
├── claim.html — Claim submission page
├── edit-listing.html — Edit Business Details
├── firebase.json — Hosting config
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file