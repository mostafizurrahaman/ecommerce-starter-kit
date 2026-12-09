# Product Module Edge Cases & Business Rules

## 1. Authentication & Role-Based Authorization

- **Public Storefront Endpoints**:
  - `GET /api/v1/products/active` — Returns only `active` products.
  - `GET /api/v1/products/:slug/details` — Returns only `active` products and their `active` variants.
  - `GET /api/v1/products/:id` — Returns full product details (with images, variants, and variant attribute values).
  - `GET /api/v1/products/:productId/variants` — Returns variants for a product (supports `isActive` query filter).
- **Moderator & Admin Listing**:
  - `GET /api/v1/products/all` (`auth("super_admin", "admin", "moderator")`) — Returns products across all statuses (`draft`, `active`, `inactive`, `archived`).
- **Admin-Only Mutation Endpoints** (`auth("super_admin", "admin")`):
  - Product creation, update, status transition, featured toggle, and deletion.
  - Variant creation, update, default variant switching, and deletion.
  - Gallery image upload, metadata update, and deletion.
- `auth(...)` executes before `multerFactory` on upload routes so unauthorized requests are rejected before buffering files in memory.
- `createdBy` is derived from the authenticated user via `getUserFromRequest(req)` rather than trusting a client-supplied user ID. System counters (`avgRating`, `reviewCount`, `totalSold`, `publishedAt`) cannot be overwritten via create/update payloads.

## 2. Validation Rules (`product.validations.ts`)

- **Numeric & Price Constraints**:
  - `price` and `originalPrice` must be positive (`> 0`).
  - `originalPrice` cannot be less than `price` (validated both at schema level and against merged DB values on `PATCH`).
  - `costPrice` must be `>= 0`; `stockQuantity`, `lowStockThreshold`, and `weightGrams` must be non-negative integers; `displayOrder` is bounded to PostgreSQL `smallint` (`0..32767`).
  - `minPrice` and `maxPrice` query filters validate `maxPrice >= minPrice`.
- **Multipart Form-Data Support**:
  - `specifications` parses JSON strings automatically when submitted via `multipart/form-data` and validates string-to-string key/value pairs.
  - `attributeValueIds` query filter accepts either an array or comma-separated UUIDs.
- **HTML Sanitization**:
  - `description` is sanitized with `sanitize-html` (`sanitizeProductDescription`) before persistence to strip unsafe scripts/attributes while preserving safe formatting tags and images.

## 3. Product Create, Update, Status & Delete Edge Cases

- **Slug Generation & Uniqueness**:
  - Slugs are generated from `title` via `generateValidatedProductSlug` (max 280 chars). Titles yielding an empty slug are rejected (`400 Bad Request`).
  - Duplicate slugs throw `409 Conflict`, with `23505` database unique constraint fallback.
- **Category & Brand Integrity**:
  - Both `createProduct` and `updateProductById` verify the referenced `category` exists and has `status === "active"`, and if `brandId` is provided, verify the `brand` exists and has `status === "active"`.
- **`hasVariants` Downgrade Protection**:
  - Disabling `hasVariants` (`true -> false`) is blocked (`400 Bad Request`) if the product already has more than 1 variant or any variant linked to `variant_attribute_values`.
- **Status Lifecycle (`updateProductStatusById`)**:
  - New products always start as `"draft"` with `isFeatured: false`.
  - Transitioning to `"active"` validates that the product's `category` (and `brand`, if set) is `"active"`, requires at least one active variant (`variants.isActive = true`), and sets `publishedAt` on first activation.
  - Transitioning away from `"active"` automatically sets `isFeatured = false`.
  - `toggleProductFeatured` rejects marking non-active products as featured (`400 Bad Request`).
- **Deletion Protection (`deleteProductById`)**:
  - Active products cannot be deleted directly (`400 Bad Request`); they must be deactivated or archived first.
  - Products with `totalSold > 0` or variants referenced in `order_items` cannot be permanently deleted (`400 Bad Request`) to preserve order history.
  - On valid deletion, `thumbnailUrl`, `ogImageUrl`, and all `product_images.imageUrl` Cloudinary URLs are collected inside `db.transaction` and cleaned up asynchronously after commit.

## 4. Variant & Attribute Combination Edge Cases

- **Single-Variant Guard**:
  - When `product.hasVariants === false`, creating a second variant is rejected (`400 Bad Request`).
  - When `product.hasVariants === true`, creating or updating a variant with an empty `attributeValueIds` array is rejected (`400 Bad Request`).
- **Attribute Rules (`validateVariantAttributes`)**:
  - Rejects duplicate UUIDs in `attributeValueIds` and missing/non-existent attribute value IDs.
  - Prevents assigning multiple values from the same `attributeId` to a single variant (e.g., two colors on one SKU).
  - Enforces all `category_attributes` marked `isRequired: true` for the product's `categoryId`.
  - Prevents duplicate attribute combinations across variants of the same product (`409 Conflict`).
- **Global SKU Uniqueness**:
  - Enforced before insert/update (`409 Conflict`) and backed by PostgreSQL unique constraint handling (`23505`).
- **Single Default Variant Partial Unique Index (`variant_one_default_per_product_idx`)**:
  - First variant created for a product automatically becomes `isDefault: true` (when active).
  - Changing or promoting a default variant clears the existing default inside `db.transaction` before setting `isDefault: true` on the target variant, preventing partial unique index violations.
  - An inactive variant cannot be marked `isDefault: true`, and an active product's last active variant cannot be deactivated or deleted.
- **Variant Delete & Default Promotion**:
  - Variants referenced in `order_items` cannot be deleted (`400 Bad Request`).
  - Deleting a `isDefault: true` variant promotes the next active variant of the product inside the same transaction.

## 5. Product Gallery Images Edge Cases

- **Primary Image Partial Unique Index (`product_images_one_primary_per_product_idx`)**:
  - If no primary image exists yet when uploading, the first uploaded image is automatically set as `isPrimary: true`.
  - When uploading or updating an image with `isPrimary: true`, the previous primary image for that product is unset inside `db.transaction` before setting the new primary image.
- **Variant Link Verification**:
  - If `variantId` is provided on upload or update, the service verifies that the variant belongs to the same `productId` (`404 Not Found` otherwise).
- **Cloudinary Rollback & Primary Re-promotion**:
  - Uploaded Cloudinary images are deleted if DB insertion fails during `uploadProductImages`.
  - Deleting the primary gallery image promotes the next image (ordered by `displayOrder`, `createdAt`) to `isPrimary: true` inside `db.transaction`, and deletes the removed file from Cloudinary after commit.

## 6. N+1 Query Avoidance

- `getAllProducts` / `getAllActiveProducts` join `categories`, `brands`, and aggregate `variantsCount` and `totalStock` in a single grouped query.
- `getProductById`, `getProductBySlug`, `getProductVariants`, `createVariant`, `updateVariantById`, and `setDefaultVariant` batch-load `variant_attribute_values`, `attribute_values`, and `attributes` in one `inArray(...)` query via `attachAttributesToVariants`.
