# Coupon Module Edge Cases & Business Rules

## 1. Authentication & Role-Based Authorization

- **Admin & Moderator Endpoints**:
  - `GET /api/v1/coupons`, `GET /api/v1/coupons/:id`, and `GET /api/v1/coupons/:id/usages` require `auth("super_admin", "admin", "moderator")`.
  - `POST /api/v1/coupons`, `PATCH /api/v1/coupons/:id`, `PATCH /api/v1/coupons/:id/status`, and `DELETE /api/v1/coupons/:id` require `auth("super_admin", "admin")`.
- **Storefront Validation Endpoint (`POST /api/v1/coupons/validate`)**:
  - Supports both guest and authenticated users via `resolveOptionalAuthUserId(req)`:
    - If no `Authorization` header is present, runs as a guest (optionally checking `guestPhone`).
    - If a `Bearer` token is supplied, verifies it strictly (`401 Unauthorized` if invalid, malformed, or inactive user) and resolves `userId` for `perUserLimit` enforcement.

## 2. Validation & Input Normalization (`coupon.validations.ts`)

- **Code Normalization**: `code` is trimmed, restricted to alphanumeric characters, hyphens, and underscores (`3..50` chars), and normalized to uppercase (e.g. `"eid50"` -> `"EID50"`).
- **Discount Type Rules**:
  - `PERCENTAGE`: `discountValue` must satisfy `0 < discountValue <= 100`, and `maxDiscountAmount` must be `> 0`.
  - `FIXED_AMOUNT`: `discountValue` must be `> 0`; if `maxDiscountAmount` is omitted on create, it defaults to `discountValue`.
- **Timestamp Window Rules**:
  - `startsAt` and `expiresAt` accept ISO date/datetime strings or `Date` objects (`null` / `"null"` clears nullable timestamps).
  - `expiresAt` must be strictly after `startsAt` when both are provided.
  - On coupon creation, `expiresAt` cannot already be in the past.
- **System-Managed Counters**: `usedCount` always initializes to `0` and cannot be modified via create/update payloads.

## 3. Update & Lifecycle Edge Cases (`coupon.services.ts`)

- **Duplicate Code Protection**: Checks `coupons.code` uniqueness before insert/update (excluding self on update) and maps PostgreSQL `23505` unique constraint violations to `409 Conflict`.
- **Merged State Consistency on `PATCH`**:
  - Evaluates `discountType`, `discountValue`, `maxDiscountAmount`, `startsAt`, and `expiresAt` against the merged existing + incoming fields so partial updates cannot leave a `PERCENTAGE` coupon with `discountValue > 100`, `maxDiscountAmount <= 0`, or `expiresAt <= startsAt`.
- **Usage Limit Floor Guard**:
  - Updating `usageLimit` to a positive value lower than `existing.usedCount` is rejected (`400 Bad Request`).
- **Activating Expired Coupons**:
  - `PATCH /api/v1/coupons/:id/status` rejects activating (`isActive: true`) a coupon whose `expiresAt` has already passed (`400 Bad Request`), requiring `expiresAt` to be extended first.
- **Lifecycle Status Filtering**:
  - `GET /api/v1/coupons` computes and filters `lifecycleStatus` (`active`, `scheduled`, `expired`, `inactive`) based on `isActive`, `startsAt`, and `expiresAt`.

## 4. Deletion & Data Integrity Protection

- **Used Coupon Protection**:
  - `deleteCouponById` runs inside `db.transaction` and blocks deletion (`400 Bad Request`) if `usedCount > 0` or if any rows exist in `coupon_usages` or `orders` referencing `couponId`, preserving historical order and discount audit records.
- **Cart Cleanup on Unused Coupon Deletion**:
  - Because `carts.couponId` uses `ON DELETE SET NULL`, deleting an unused coupon resets `couponId = null` and `discountAmount = "0.00"` on any `carts` referencing it inside the same transaction so stale discount amounts do not persist.

## 5. Reusable Eligibility & Discount Engine (`validateAndCalculateCouponDiscount`)

- Designed to be shared across `coupons`, `carts`, and `orders` (accepting an optional Drizzle transaction executor).
- Enforces in order:
  1. Coupon exists (`404 Not Found`).
  2. `isActive === true` (`400 Bad Request`).
  3. Within `[startsAt, expiresAt]` time window (`400 Bad Request`).
  4. Global `usageLimit === 0 || usedCount < usageLimit` (`400 Bad Request`).
  5. `subtotal >= minOrderAmount` (`400 Bad Request`).
  6. Per-user / per-guest-phone limit (`perUserLimit > 0`) checked against `coupon_usages` when `userId` or `guestPhone` is provided (`400 Bad Request`).
- **Discount Cap & Floor**:
  - Caps percentage discount by `maxDiscountAmount` (when `> 0`) and clamps `discountAmount` to `subtotal` so the final payable amount never drops below `0.00`.
