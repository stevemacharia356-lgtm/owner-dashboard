# KNOWLEDGE.md — KEDIRECTORY OWNER DASHBOARD V1.2 (COMPLETE)

## PROJECT OVERVIEW
A dedicated web app for Business Owners to claim their listings on Kedirectory, view their page, and manage their presence. 
Deployed to owners.kedirectory.co.ke (Firebase Hosting target: owner-dashboard-d723e).

## STACK
Vanilla HTML/CSS/JS + Firebase SDK (Auth, Firestore, Storage, Functions) + Firebase Hosting.

## AUTHENTICATION
- Firebase Auth (Email/Password + Magic Link).
- Registration is open to anyone, but they cannot see or edit anything until they successfully claim a listing and it is approved by the Admin.

## THE CLAIM WORKFLOW
1. **Public Site:** The owner sees their business on `kedirectory.co.ke` and clicks the orange "Claim this business" button.
2. **Redirect:** They are sent to `owners.kedirectory.co.ke/claim.html?dir={directoryId}&id={listingId}`.
3. **Submission:** They log in, and submit the claim. This creates a document in the `claims` collection with `status: "pending"`.
4. **Admin Approval:** The Admin reviews the claim in the Admin Dashboard and clicks "Approve". This triggers the `adminApproveClaim` Cloud Function.
5. **Ownership:** The Cloud Function injects the owner's `uid` into the listing's `ownerUid` and sets `verified: true`.

## OWNER DASHBOARD PAGES
1. **`index.html` (Login/Register):** Clean, modern UI. Handles Email/Password and Magic Links.
2. **`claim.html` (Claim Form):** Fetches the listing details from the URL parameters. Checks if it's already claimed. Submits the claim request to Firestore.
3. **`dashboard.html` (My Listings):** Fetches ALL directories, searches through every listing, and only displays listings where `listing.ownerUid === currentUser.uid`.
4. **`edit-listing.html` (Editor):** Allows owners to edit their Name, Phone, WhatsApp, Description, Directions, and upload a new Thumbnail. Saves directly to the `listings` array.

## THE AI UPDATE PIPELINE (NEXT PHASE)
When an owner edits their listing and clicks "Save", the form updates Firestore. 
- Currently, the changes appear on the public site after the next scheduled build (every 6 hours) or when the Admin clicks "Publish All Changes".
- *Future Phase:* A Smart Update pipeline will compare the old and new description, and if changed, it will automatically trigger the AI to regenerate the Blog and FAQs.

## SECURITY & RULES
- **Firestore Rules:** Owners can `create` claims. Owners can `read` their own claims. Only Admin can `update` or `delete` claims. Owners can only `update` the `listings` array of a directory (and only for their own listing).
- **Storage Rules:** Owners can only write to their own folder: `owners/{uid}/`.

## FOLDER STRUCTURE
owner-dashboard/
├── index.html — Login / Registration
├── dashboard.html — My Listings
├── claim.html — Claim submission page
├── edit-listing.html — Edit Business Details
├── firebase.json — Hosting config
├── .firebaserc — Target config
└── OWNER-KNOWLEDGE.md — This file