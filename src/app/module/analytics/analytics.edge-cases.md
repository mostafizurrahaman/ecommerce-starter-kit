# Analytics Module — Edge Cases & Business Rules

## 1. Authentication & Authorization
- `POST /analytics/heartbeat` is public and supports both guest visitors (`visitorId` body/header/cookie or IP+UA hash fallback) and authenticated users (decoded JWT `id`).
- `GET /analytics/visitors` is restricted to `super_admin`, `admin`, and `moderator`.

## 2. Passive Tracking & Data Volume Control
- `trackVisitor` middleware skips `OPTIONS` preflight requests and executes `recordVisitorActivity` asynchronously without blocking or failing normal API requests if a transient DB error occurs.
- `visitor_activities` enforces a unique index on `(visitor_key, bucket_hour)` and uses `ON CONFLICT DO UPDATE` so each visitor creates at most one row per hour while accurately incrementing `hit_count` and updating `last_seen_at`.

## 3. Date & Period Filtering
- `period` supports `"hourly"`, `"weekly"`, `"monthly"`, and `"yearly"` (default `"hourly"`).
- When both `startDate` and `endDate` are provided, `endDate` must be on or after `startDate`.
- `activeWindowMinutes` accepts integers `1..60` (default `1`) to compute `activeNow`, `activeAuthenticatedNow`, and `activeGuestsNow`, alongside `activeLast5Minutes`.
