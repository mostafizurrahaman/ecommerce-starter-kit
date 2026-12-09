# Cart Module Edge Cases & Business Rules

## 1. Authentication, Guest Sessions & Ownership

- **Dual Actor Resolution (`resolveCartActor`)**:
  - Authenticated requests (`Authorization: Bearer <token>`) resolve `userId` strictly (invalid/expired tokens or inactive users throw `401 Unauthorized`).
  - Guest requests identify their cart via the `x-session-token` header or `cartSessionToken` HTTP-only cookie (`extractSessionToken`).
  - When a guest adds their first item without an existing `sessionToken`, the server generates a random 32-character `nanoid` token, stores it on `carts.sessionToken`, sets the `cartSessionToken` cookie, and returns `sessionToken` in the response payload.
- **Guest-to-User Merge (`POST /api/v1/carts/merge`)**:
  - Protected by `auth()` so only authenticated users can merge a guest cart (`userId IS NULL`) into their own cart (`userId`).
- **IDOR Protection**:
  - `updateCartItemQuantity` and `removeCartItem` filter `cart_items` by both `itemId` and the resolved actor's `cartId` (`and(eq(cart_items.id, itemId), eq(cart_items.cartId, cart.id))`), preventing users from modifying or deleting items in another user's cart.

## 2. Stock, Availability & Item Mutations

- **Availability Checks on Add/Update**:
  - `addItemToCart` and `updateCartItemQuantity` verify the target `variant` exists and that `variant.isActive === true`, `product.status === "active"`, and `category.status === "active"` (`400 Bad Request` otherwise).
  - Adding an existing `variantId` sums `(existingQuantity + requestedQuantity)` and enforces `nextQuantity <= variant.stockQuantity` inside `db.transaction`.
- **Stale Item & Stock Drift Handling on `GET /api/v1/carts`**:
  - If a product/variant is deactivated after being added, or if `stockQuantity` drops below `cart_item.quantity`, `buildEnrichedCartResponse` flags `isAvailable: false`, sets `unavailableReason`, appends a message to `warnings`, and computes `subtotal` using only available stock (`min(quantity, stockQuantity)`).
- **N+1 Query Avoidance**:
  - `cart_items`, `variants`, `products`, and `categories` are fetched in one joined query, and variant attribute values are batch-loaded via `attachAttributesToVariants`.

## 3. Coupon Integration & Dynamic Recalculation

- **Applying Coupons (`POST /api/v1/carts/coupon`)**:
  - Requires a non-empty cart with `subtotal > 0`.
  - Delegates eligibility, date window, usage limits, `perUserLimit` (using `userId` or `guestPhone`), and discount calculation to `validateAndCalculateCouponDiscount` inside `db.transaction`.
- **Automatic Recalculation & Auto-Removal (`recalculateCartCoupon`)**:
  - Runs automatically on `getMyCart`, `addItemToCart`, `updateCartItemQuantity`, `removeCartItem`, and `mergeGuestCart` whenever `carts.couponId` is set.
  - Updates `carts.discountAmount` when item quantities/prices change, and automatically clears `couponId = null` and `discountAmount = "0.00"` (reporting the reason in `warnings`) if the cart becomes empty, drops below `minOrderAmount`, or the coupon expires/deactivates.

## 4. Guest Cart Merge Edge Cases (`mergeGuestCart`)

- Runs atomically inside `db.transaction`:
  - Skips guest items whose product, category, or variant is no longer active or has `stockQuantity <= 0`.
  - Sums quantities for variants present in both guest and user carts, capping at `variant.stockQuantity`.
  - Preserves the user cart's existing coupon if one is already applied; otherwise carries over the guest cart's coupon and recalculates `discountAmount` against the merged subtotal.
  - Deletes the guest cart (cascading any remaining guest `cart_items`) and clears the `cartSessionToken` cookie.
