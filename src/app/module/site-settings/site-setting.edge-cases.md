# Site Settings Module Edge Cases & Business Rules

## 1. Authentication & Role-Based Authorization

- **Public Storefront Endpoints**:
  - `GET /api/v1/site-settings` — Returns a keyed dictionary of all setting types (falling back to default shadcn themes for `light_theme` and `dark_theme` when unconfigured) plus stored DB entries.
  - `GET /api/v1/site-settings/themes/presets` — Returns default shadcn/ui light and dark theme tokens.
  - `GET /api/v1/site-settings/:key` — Returns a single setting by key (returns default preset with `isDefault: true` for unconfigured `light_theme`/`dark_theme`, or `404 Not Found` for other unconfigured keys).
- **Admin Mutation Endpoints**:
  - `PUT /api/v1/site-settings/:key` and `PATCH /api/v1/site-settings/:key` require `auth("super_admin", "admin")`.
  - `DELETE /api/v1/site-settings/:key` requires `auth("super_admin")`.

## 2. Per-Key Schema Validation (`site-setting.validations.ts`)

- **Allowed Keys (`SettingTypeEnum`)**: `light_theme`, `dark_theme`, `site_meta`, `social_links`, `contact_info`, `shipping_charge`, and `delivery_fee_type`. Unknown keys are rejected with `400 Bad Request`.
- **Shadcn Theme Format (`light_theme` & `dark_theme`)**:
  - Enforces standard shadcn/ui CSS variable tokens (`background`, `foreground`, `card`, `card-foreground`, `popover`, `popover-foreground`, `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `muted`, `muted-foreground`, `accent`, `accent-foreground`, `destructive`, `border`, `input`, `ring`, `radius`, plus optional `destructive-foreground`, `chart-1`..`chart-5`, and `sidebar*` tokens).
  - Validates color tokens against `oklch(...)`, `hsl(...)`/`hsla(...)`, `rgb(...)`/`rgba(...)`, hex (`#RGB`/`#RRGGBB`/`#RRGGBBAA`), and Tailwind v3 HSL triplets (`222.2 84% 4.9%`).
  - Validates `radius` against CSS length units (`rem`, `px`, `em`, or `0`), defaulting to `"0.625rem"`.
- **`delivery_fee_type`**:
  - Requires `insideDhaka` and `outsideDhaka` as non-negative numbers (`>= 0`).
- **`shipping_charge`**:
  - Requires `insideDhaka` and `outsideDhaka` (`>= 0`), plus optional `freeShippingThreshold`, `isFreeShippingEnabled`, and delivery day estimates.
- **`site_meta`, `social_links`, `contact_info`**:
  - Validates URLs (`http`/`https`), email addresses, phone formats, keyword limits (`<= 30`), and field lengths.

## 3. Upsert, Partial Patch & Data Consistency

- **Atomic Upsert (`PUT /:key`)**: Uses `onConflictDoUpdate` on the unique `site_settings.key` column so concurrent writes do not fail with duplicate-key errors.
- **Merged Validation on Partial Update (`PATCH /:key`)**:
  - Rejects empty request bodies (`400 Bad Request`).
  - Runs inside `db.transaction`: merges incoming partial fields onto the stored `value` (or onto `DEFAULT_SHADCN_LIGHT_THEME` / `DEFAULT_SHADCN_DARK_THEME` for unconfigured themes) and validates the complete merged object via `validateMergedSettingValue` before saving.
  - Non-theme settings that have not been created yet return `404 Not Found` on `PATCH` (requiring `PUT` for initial creation).
- **Reusable Delivery Fee Lookup (`getDeliveryFeeConfig`)**:
  - Reads `delivery_fee_type` first and falls back to `shipping_charge` if `delivery_fee_type` is not configured, allowing downstream `orders` checkout to resolve `insideDhaka` / `outsideDhaka` fees consistently.
