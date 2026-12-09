# Address Module Edge Cases & Business Rules

## 1. Authentication & Ownership Authorization

- **Authenticated User Endpoints (`auth()`)**:
  - `POST /api/v1/addresses`, `GET /api/v1/addresses`, `GET /api/v1/addresses/:id`, `PATCH /api/v1/addresses/:id`, and `DELETE /api/v1/addresses/:id` require authentication.
  - `userId` is always derived from the authenticated user via `getUserFromRequest(req)` and is never accepted from client payloads.
- **Resource Ownership / IDOR Protection**:
  - `GET /api/v1/addresses` filters strictly by `addresses.userId = user.id`.
  - `GET /api/v1/addresses/:id` verifies `address.userId === user.id` (unless caller has `super_admin`, `admin`, or `moderator` role), throwing `403 Forbidden` otherwise.
  - `PATCH /api/v1/addresses/:id` and `DELETE /api/v1/addresses/:id` allow modifications/deletions only by the owning user (`403 Forbidden` for non-owners).
- **Admin Endpoint**:
  - `GET /api/v1/addresses/all` requires `auth("super_admin", "admin", "moderator")` and supports filtering by `userId`, `city`, `state`, and search.

## 2. Validation Rules (`address.validations.ts`)

- **Bangladeshi Phone Format**: `phoneNumber` is validated against `bdPhoneRegex` (`8801XXXXXXXXX`).
- **PostgreSQL Column Length Alignment**:
  - `postalCode` must be a 4-digit string (`/^\d{4}$/`) matching `varchar(4)` in `addresses.ts`.
  - `addressLine1` and `addressLine2` are capped at `500` characters (`varchar(500)`).
  - `city`, `state`, and `country` are capped at `50` characters (`varchar(50)`), with `country` defaulting to `"bangladesh"`.
- **Empty Update Guard**: `PATCH /api/v1/addresses/:id` rejects empty request bodies via `.refine(...)`.

## 3. Data Integrity & Duplicate Prevention (`address.services.ts`)

- **Per-User Address Cap**: Limits each user to `20` saved addresses (`400 Bad Request` if exceeded).
- **Duplicate Address Prevention**: Checks for an existing address owned by the same user with identical `phoneNumber`, `postalCode`, and case-insensitive `addressLine1`, `city`, and `state` (excluding self on update), returning `409 Conflict` if duplicated.
- **Order History Safety on Delete**:
  - `orders.addressId` uses `ON DELETE SET NULL` while `orders.shippingAddress` preserves a text snapshot of the delivery address, so deleting a saved address safely sets `orders.addressId = NULL` without breaking historical order records.
