# Orders Module — Edge Cases & Business Rules

## 1. Authentication, Guest Checkout & Authorization
- `POST /` supports both authenticated users (via Bearer token) and guest users (via `x-session-token` / `cartSessionToken` cookie or direct `items` payload).
- Guest checkout cannot pass `addressId`; it must provide `customerName`, `customerPhone`, and `shippingAddress`.
- Authenticated users passing `addressId` must own that address (`addresses.userId === user.id`).
- `GET /track/:orderNumber` requires matching `phone` query parameter to prevent unauthorized order enumeration.
- `GET /my-orders`, `GET /my-orders/:id`, and `PATCH /:id/cancel` require `auth()` and enforce ownership (`orders.userId === user.id`).
- `GET /` , `GET /:id`, and `PATCH /:id/status` require `super_admin`, `admin`, or `moderator`.
- `POST /admin` requires `super_admin`, `admin`, or `moderator` and creates orders on behalf of a customer (`userId` optional/nullable for walk-in/phone orders) without attributing the order to the admin's own `userId`.
- `PATCH /:id/payment-status` is restricted to `super_admin` and `admin`.

## 2. ACID Transactions & Concurrency Protection
- Order placement (`createOrder`), customer cancellation (`cancelMyOrder`), and admin status transitions (`updateOrderStatus`) run inside `db.transaction`.
- Stock is decremented atomically with `gte(variants.stockQuantity, quantity)` in the `WHERE` clause so concurrent checkouts cannot oversell inventory.
- `products.totalSold` is incremented on checkout and decremented (clamped at 0 via `GREATEST(0, ...)`) when an order is cancelled or returned.
- Coupon `usedCount` is incremented atomically with `or(isNull(coupons.usageLimit), lt(coupons.usedCount, coupons.usageLimit))` and a `couponUsages` record is created in the same transaction.

## 3. Server-Side Pricing & Snapshots
- Client-sent prices, discounts, or totals are never trusted; `unitPrice`, `lineTotal`, `subtotal`, `discountAmount`, `deliveryCharge`, and `totalAmount` are computed server-side.
- Each `order_items` row snapshots `productTitle`, `variantSku`, `attributeSummary`, and `unitPrice` so later product edits do not alter historical orders.
- Delivery charge is resolved from `site_settings` (`shipping_charge`), respecting `isFreeShippingEnabled` and `freeShippingThreshold`.

## 4. Payment & Order Status State Machine
- Manual payment methods (`bkash_manual`, `nagad_manual`, `rocket_manual`, `bank_transfer`) require both `manualTrxId` and `manualSenderNumber` and initialize `paymentStatus` to `"pending_verification"`. `cod` initializes `paymentStatus` to `"unpaid"`.
- Customers can only cancel orders while `orderStatus === "pending"`.
- Admin status transitions follow `VALID_ORDER_STATUS_TRANSITIONS`:
  - `pending` -> `confirmed` | `cancelled`
  - `confirmed` -> `processing` | `cancelled`
  - `processing` -> `shipped` | `cancelled`
  - `shipped` -> `delivered` | `returned`
  - `delivered` -> `returned`
  - `cancelled` & `returned` are terminal states.
- Cancelled orders cannot be marked as `"paid"`.
