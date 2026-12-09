# Dashboard Module — Edge Cases & Business Rules

## 1. Authentication & Authorization
- `GET /overview` is restricted to `super_admin`, `admin`, and `moderator`.

## 2. Aggregation & Query Efficiency
- `getAdminOverview` reuses each module's `get*Stats()` service in parallel via `Promise.all` rather than duplicating SQL aggregation logic.
- `recentOrders` returns only the 5 most recent orders with lightweight columns (omitting full shipping addresses and line items).
- `lowStockVariants` returns up to 10 variants where `stockQuantity <= lowStockThreshold`, ordered ascending by `stockQuantity` so out-of-stock items surface first.
