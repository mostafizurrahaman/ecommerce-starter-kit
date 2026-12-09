# Users Module — Edge Cases & Business Rules

## 1. Sensitive Data Protection
- All user queries use an explicit `safeUserColumns` projection so `passwordHash` is never returned in any response.

## 2. Authentication & Role-Based Authorization
- Self-service routes (`GET /me`, `PATCH /me`, `DELETE /me`) require any authenticated active user (`auth()`).
- Listing and viewing users (`GET /`, `GET /:id`) require `super_admin`, `admin`, or `moderator`.
- Updating a user's status (`PATCH /:id/status`) requires `super_admin` or `admin`; only `super_admin` can modify the status of an `admin` or `super_admin` account.
- Updating a user's role (`PATCH /:id/role`) is restricted to `super_admin`.

## 3. Self-Modification & Account Integrity
- Users cannot change their own `status` (`PATCH /:id/status`) or `role` (`PATCH /:id/role`).
- `super_admin` accounts cannot be self-deactivated via `DELETE /me`.
- Updating `phone` in `PATCH /me` verifies uniqueness against other users and throws `409 ConflictError` if already taken.

## 4. Status Transitions
- Setting a user's status to `"blocked"` requires a non-empty `blockedReason` and records `blockedAt`.
- Transitioning a user back to `"active"` or `"pending"` clears `blockedReason`, `blockedAt`, and `deletionReason`.
- Deactivating a user sets `status = "deactivated"` and stores optional `deletionReason`.
