# Banner Module — Edge Cases & Business Rules

## 1. Authentication & Authorization
- `GET /active` and `GET /:id` are public so storefronts can render active banners.
- `POST /`, `GET /`, and `PATCH /:id` require `super_admin`, `admin`, or `moderator`.
- `DELETE /:id` is restricted to `super_admin` and `admin`.

## 2. Image Handling & Orphan Cleanup
- Creating a banner accepts either an uploaded `image` file (via `multerFactory`, max 5MB) or an `imageUrl` string. If neither is provided, `400 BadRequest` is returned.
- If a Cloudinary upload succeeds and the subsequent database insert or update fails, the newly uploaded Cloudinary image is deleted best-effort.
- When updating a banner with a new image, the previous Cloudinary image is deleted best-effort after the database update succeeds.
- Deleting a banner also performs best-effort deletion of its Cloudinary image.

## 3. Schedule & Lifecycle Validation
- `endsAt` must be strictly greater than `startsAt` on both create and update.
- On `PATCH /:id`, if only one of `startsAt` or `endsAt` is provided, it is validated against the existing banner's other timestamp (`effectiveEndsAt > effectiveStartsAt`).
- `GET /active` returns only banners where `isActive = true` and `startsAt <= now < endsAt`.
- Every banner response includes a computed `lifecycleStatus`: `"active"`, `"scheduled"`, `"expired"`, or `"inactive"`.
