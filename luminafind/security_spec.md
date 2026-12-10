# LuminaFind Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Identity & Verified Email Gate**: Every write operation in `/users`, `/items`, `/item_secrets`, `/matches`, `/verifications`, and `/notifications` requires an authenticated user with `request.auth != null && request.auth.token.email_verified == true`.
2. **PII Isolation**: User emails are stored strictly inside `/users/{userId}/private/info` and can ONLY be read or written by `request.auth.uid == userId`. Public user profiles at `/users/{userId}` never contain `email`, `phone`, or `address`.
3. **Hidden Verification Traits Isolation**: Secret verification traits extracted by the Vision & Intake Agent for found items are stored in `/item_secrets/{itemId}` and can ONLY be read or created by the reporter (`ownerId == request.auth.uid`) where the parent item `/items/{itemId}` exists.
4. **Strict Key & Size Enforcement**: Every entity validation helper (`isValidUserPublic`, `isValidUserPrivate`, `isValidItemReport`, `isValidItemSecret`, `isValidItemMatch`, `isValidVerification`, `isValidNotification`) enforces `.keys().hasAll(...)`, `.keys().hasOnly(...)`, and explicit `.size()` boundaries on every string and array field, plus `request.time` temporal integrity on `createdAt`/`updatedAt`.
5. **Terminal State Locking**: Once an `ItemReport` reaches `status == 'Recovered'`, or an `ItemMatch` reaches `status == 'Recovered'` or `'Rejected'`, or a `VerificationRecord` reaches `'verified'` or `'rejected'`, no further updates are permitted.
6. **Secure List Queries**: No blanket `allow list: if isSignedIn();` rules exist. Every `allow list` rule explicitly constrains `resource.data` (e.g., `resource.data.ownerId == request.auth.uid`, `resource.data.recipientId == request.auth.uid`, or `resource.data.status in ['Reported', 'Matched', 'Pending Verification', 'Verified', 'Recovered']`).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Payload 1 (Identity Spoofing on Item Creation)**: Authenticated user `uid_attacker` creates `/items/item_1` with `ownerId: "uid_victim"`. -> `PERMISSION_DENIED`
2. **Payload 2 (Unverified Email Write)**: User with `email_verified: false` attempts to create `/items/item_2`. -> `PERMISSION_DENIED`
3. **Payload 3 (Shadow Field Injection on Update)**: Owner updates `/items/item_1` with `{ status: "Matched", isAdmin: true, updatedAt: request.time }`. -> `PERMISSION_DENIED`
4. **Payload 4 (Terminal State Mutation)**: Owner attempts to update `/items/item_recovered` whose existing `status` is `"Recovered"`. -> `PERMISSION_DENIED`
5. **Payload 5 (PII Read by Non-Owner)**: User `uid_attacker` attempts `get` on `/users/uid_victim/private/info`. -> `PERMISSION_DENIED`
6. **Payload 6 (Item Secret Leak to Non-Owner)**: Claimant `uid_attacker` attempts `get` on `/item_secrets/item_found_1` belonging to `uid_finder`. -> `PERMISSION_DENIED`
7. **Payload 7 (Denial-of-Wallet String Overflow)**: User submits `description` with 5,000 characters (`maxLength: 1200`) to `/items/item_3`. -> `PERMISSION_DENIED`
8. **Payload 8 (Client Timestamp Forgery)**: User creates `/items/item_4` with a forged past or future `createdAt` not equal to `request.time`. -> `PERMISSION_DENIED`
9. **Payload 9 (Immortal Field Mutation)**: Owner updates `/items/item_1` changing `createdAt` or `ownerId`. -> `PERMISSION_DENIED`
10. **Payload 10 (Unbounded Array Injection in ItemSecret)**: User creates `/item_secrets/item_1` with `verificationTraits` containing 10 elements (`maxLength: 3`). -> `PERMISSION_DENIED`
11. **Payload 11 (Orphaned Match Creation)**: User attempts to create `/matches/match_1` referencing a non-existent `lostItemId`. -> `PERMISSION_DENIED`
12. **Payload 12 (Unauthorized Notification Scraping)**: User `uid_attacker` executes a list query on `/notifications` without filtering `recipientId == request.auth.uid`. -> `PERMISSION_DENIED`
