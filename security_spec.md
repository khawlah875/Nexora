# NEXORA Firestore Security Specification

## 1. Data Invariants
- Every user profile (`/users/{userId}`) is strictly readable and writable only by its authenticated, verified owner (`request.auth.uid == userId`).
- Clients cannot self-promote `plan` to `'pro'` on profile creation or update; `plan` must remain `'free'` until a verified backend billing webhook promotes it.
- Every project (`/projects/{projectId}`) and its nested files (`/projects/{projectId}/files/{fileId}`) belong to a single `ownerId`; subcollection access checks the parent project's `ownerId`.
- Every conversation (`/conversations/{conversationId}`) and its messages (`/conversations/{conversationId}/messages/{messageId}`) belong to a single `ownerId`; subcollection access checks the parent conversation's `ownerId`.
- Every published site (`/publishedSites/{slug}`) is publicly readable by slug (`get`), never listable globally, and writable only by the owner of the referenced `projectId`.
- Every billing order (`/billingOrders/{orderId}`) stores no raw card details, is owner-only readable/listable, and starts in `'pending_provider_setup'` or `'awaiting_checkout'`.
- All timestamps (`createdAt`, `updatedAt`, `publishedAt`) must equal `request.time` on write.
- All document IDs match `^[a-zA-Z0-9_\-]+$` and stay under 128 characters.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read of `/users/userA` -> DENIED
2. Authenticated `userB` reading `/users/userA` (PII leak) -> DENIED
3. Creating `/users/userA` with `plan: "pro"` (self-promotion) -> DENIED
4. Updating `/users/userA` to include shadow field `isAdmin: true` -> DENIED
5. Creating `/projects/p1` with `ownerId: "userB"` while signed in as `userA` -> DENIED
6. Listing `/projects` without `where('ownerId', '==', uid)` -> DENIED
7. Creating `/projects/p1/files/f1` under a parent project owned by `userB` -> DENIED
8. Creating `/conversations/c1/messages/m1` with `content` > 100KB -> DENIED
9. Creating `/publishedSites/evil` pointing to a `projectId` owned by `userB` -> DENIED
10. Listing `/publishedSites` globally to scrape all published apps -> DENIED
11. Creating `/billingOrders/o1` with raw card field `cardNumber` -> DENIED
12. Updating `/projects/p1` with forged `createdAt` or changed `ownerId` -> DENIED
