# Meridian Security Specification

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every user document lives under `/users/{userId}/...`. Profile PII (`email`, `displayName`) is stored in `/users/{userId}/private/profile`, readable and writable exclusively by `request.auth.uid == userId`.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` must equal `request.auth.uid` on create and cannot change on update. `createdAt` must equal `request.time` on create and cannot change on update. `updatedAt` must equal `request.time` on both create and update.
4. **Schema Closure & Action-Based Updates**: Every create validates `hasAll` and `hasOnly`. Every update runs the standalone `isValid*` helper AND restricts changed fields via `affectedKeys().hasOnly(...)`.
5. **Bounded Numeric & String Values**: Every string enforces `.size()` bounds; every financial amount, share count, and percentage enforces realistic numeric bounds (`>= 0`, `<= 1000000000` for amounts/prices, `<= 100` for percentages).
6. **Query Enforcer**: Every `allow list` validates `isOwner(userId) && resource.data.ownerId == request.auth.uid` with zero client-delegated trust.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user read**: User B attempts `get` on `/users/userA/private/profile`.
2. **Cross-user list**: User B attempts `list` on `/users/userA/transactions`.
3. **Unverified email write**: Signed-in user with `email_verified: false` creates a transaction.
4. **Owner spoofing**: User A creates `/users/userA/budgets/b1` with `ownerId: "userB"`.
5. **Shadow field injection**: User A creates a holding with extra field `isAdmin: true`.
6. **ID poisoning**: User A creates `/users/userA/transactions/{200-char-invalid-id$!}`.
7. **Immutable field mutation**: User A updates `ownerId` or `createdAt` on an existing transaction.
8. **Client timestamp forgery**: User A creates a goal with `createdAt` set to a past timestamp instead of `request.time`.
9. **Negative amount poisoning**: User A creates a transaction with `amount: -500`.
10. **Percentage overflow**: User A updates profile with `needsPct: 80, wantsPct: 40, investPct: 10, bufferPct: 0` (sum > 100) or `targetPct: 150` on a holding.
11. **Value type poisoning on update**: User A updates `monthlyLimit` to `"unlimited"` or a 1MB string in `note`.
12. **Symbol regex bypass**: User A creates a holding with `symbol: "bad symbol!@#"`.
