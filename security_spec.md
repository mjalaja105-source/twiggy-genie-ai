# Twiggy Genie — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`favorites`, `orders`, `recentlyViewed`) is readable and writable **only** by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **No Shadow Fields**: Creates enforce both `keys().hasAll(...)` and `keys().hasOnly(...)`; updates enforce `affectedKeys().hasOnly(...)`.
3. **Immutable Identity & Timestamps**: `uid`, `userId`, `restaurantId`, `orderId`, and `createdAt` cannot change after creation. Server time (`request.time`) is strictly required for timestamp fields.
4. **Terminal State Locking**: Order records reaching `DELIVERED` or `CANCELLED` cannot be updated.
5. **Bounded Strings & Arrays**: Every string field enforces `.size()` limits; `allergens` array is bounded to `<= 10` items and checked for element type when non-empty.
6. **ID Hardening**: Single-document operations validate path IDs with `^[a-zA-Z0-9_\-]+$` and max length 128.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`
2. Authenticated user `u2` reading `/users/u1` (PII leak attempt)
3. User `u1` creating `/users/u1` with `uid: "u2"` (identity spoofing)
4. User `u1` creating `/users/u1` with extra ghost field `isAdmin: true` (shadow field)
5. User `u1` creating `/users/u1` with `email_verified: false` (spoofed email)
6. User `u1` creating `/users/u1` with `diet: "paleo"` (invalid enum)
7. User `u1` creating `/users/u1` with 20 allergens (unbounded array)
8. User `u1` creating `/users/u1` with client-forged `updatedAt: "2020-01-01"` instead of `request.time`
9. User `u1` updating `/users/u1/orders/ord1` once status is `DELIVERED` (terminal state bypass)
10. User `u1` updating `/users/u1/orders/ord1` with `total: -100` (negative total poisoning)
11. User `u1` writing `/users/u1/favorites/<150-char-junk>` (ID poisoning)
12. User `u2` listing `/users/u1/orders` (unauthorized query scraping)
