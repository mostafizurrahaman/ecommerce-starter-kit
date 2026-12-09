// Category Schema:
export const categorySortableFields = [
  "displayOrder",
  "status",
  "updatedAt",
  "createdAt",
  "isFeatured",
  "depth",
];
export const categoryDefaultSortableField = "createdAt";
export const categorySearchableFields = ["title", "slug", "description"];
export const CategoryView = {
  FLAT: "flat",
  TREE: "tree",
} as const;

// Brand Constant:
export const brandSortableFields = [
  "displayOrder",
  "status",
  "createdAt",
  "updatedAt",
  "isFeatured",
];

// Attribute Constant:
export const attributeSortableFields = [
  "name",
  "sortOrder",
  "createdAt",
  "updatedAt",
];

export const attributeValueSortableFields = [
  "value",
  "sortOrder",
  "createdAt",
  "updatedAt",
];

// Product Constant:
export const productSortableFields = [
  "title",
  "price",
  "status",
  "isFeatured",
  "totalSold",
  "avgRating",
  "publishedAt",
  "createdAt",
  "updatedAt",
];

// Coupon Constant:
export const couponSortableFields = [
  "code",
  "discountValue",
  "minOrderAmount",
  "usedCount",
  "startsAt",
  "expiresAt",
  "isActive",
  "createdAt",
  "updatedAt",
];

export const couponLifecycleStatuses = [
  "active",
  "scheduled",
  "expired",
  "inactive",
] as const;

// Address Constant:
export const addressSortableFields = ["city", "state", "postalCode", "country"];

