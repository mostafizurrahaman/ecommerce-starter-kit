# Media Uploads Module — Edge Cases & Business Rules

## 1. Authentication & Authorization
- All endpoints require authentication via `auth(...)`.
- Uploading, listing, viewing, updating status, and deleting single media items are restricted to `super_admin`, `admin`, and `moderator`.
- Bulk cleanup of stale pending media (`DELETE /cleanup/pending`) is restricted to `super_admin` and `admin`.

## 2. Upload & Orphan Prevention
- At least one image file (`files` field, up to 10 images, max 10MB each via `multerFactory`) must be provided.
- `productId` must be a valid UUID and must reference an existing row in `products`; otherwise `404 NotFoundError` is thrown before any Cloudinary upload occurs.
- If Cloudinary upload succeeds for one or more files and a subsequent upload or database insert fails, previously uploaded Cloudinary assets in that batch are cleaned up best-effort (`cloudinary.uploader.destroy`) so orphaned assets are not left behind.
- Newly uploaded media records start with `status = "pending"`.

## 3. Deletion & Cleanup
- Deleting a media upload removes the database record first and then performs best-effort deletion of the asset on Cloudinary using `publicId`.
- `DELETE /cleanup/pending` removes only `status = "pending"` records older than `olderThanHours` (default `24`, range `1..720`) and destroys their Cloudinary assets; `"attached"` media records are never affected.

## 4. Database Relationships
- `media_uploads.product_id` references `products.id` with `onDelete: "cascade"`.
- `media_uploads.uploaded_by` references `users.id` with `onDelete: "set null"`.
