import { and, asc, eq, inArray, ne } from "drizzle-orm";
import sanitizeHtml from "sanitize-html";
import { db } from "@/app/db";
import {
  attribute_values,
  attributes,
  brands,
  categories,
  categoryAttributes,
  variantAttributeValues,
  variants,
} from "@/app/db/schemas";
import { BadRequest, ConflictError, NotFoundError } from "@/app/errors";
import { generateSlug } from "@/app/utils";

export const generateValidatedProductSlug = (
  text: string,
  fieldName = "Title",
) => {
  const slug = generateSlug(text)?.trim().toLowerCase();

  if (!slug) {
    throw new BadRequest(
      `${fieldName} must contain alphanumeric characters to generate a valid slug.`,
    );
  }

  return slug.slice(0, 280);
};

export const formatMoney = (value: number): string => value.toFixed(2);

export const sanitizeProductDescription = (
  html: string | null | undefined,
): string | null | undefined => {
  if (html === undefined || html === null) return html;

  return sanitizeHtml(html, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "img",
      "h1",
      "h2",
      "span",
      "div",
      "u",
      "s",
    ],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ["src", "srcset", "alt", "title", "width", "height"],
      a: ["href", "name", "target", "rel"],
      "*": ["class"],
    },
    allowedSchemes: ["http", "https", "mailto"],
  });
};

export const isCloudinaryUploadUrl = (
  url: string | null | undefined,
): url is string =>
  typeof url === "string" &&
  url.includes("res.cloudinary.com") &&
  url.includes("/upload/");

export const getPgConstraintCode = (error: unknown): string | undefined => {
  if (!error || typeof error !== "object") return undefined;
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  if (typeof err.code === "string") return err.code;
  if (err.cause && typeof err.cause.code === "string") return err.cause.code;
  return undefined;
};

export const validateCategoryAndBrand = async (
  categoryId?: string,
  brandId?: string | null,
) => {
  if (categoryId) {
    const [category] = await db
      .select({ id: categories.id, status: categories.status })
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1);

    if (!category) {
      throw new NotFoundError("Category not found.");
    }

    if (category.status !== "active") {
      throw new BadRequest(
        `Cannot assign a product to a ${category.status} category.`,
      );
    }
  }

  if (brandId) {
    const [brand] = await db
      .select({ id: brands.id, status: brands.status })
      .from(brands)
      .where(eq(brands.id, brandId))
      .limit(1);

    if (!brand) {
      throw new NotFoundError("Brand not found.");
    }

    if (brand.status !== "active") {
      throw new BadRequest(
        `Cannot assign a product to an ${brand.status} brand.`,
      );
    }
  }
};

export const validateVariantAttributes = async (
  productId: string,
  categoryId: string,
  attributeValueIds: string[],
  excludeVariantId?: string,
) => {
  const uniqueIds = new Set(attributeValueIds);
  if (uniqueIds.size !== attributeValueIds.length) {
    throw new BadRequest("Duplicate attributeValueIds are not allowed.");
  }

  // Fetch all attributes assigned to the product's category
  const categoryAttrs = await db
    .select({
      attributeId: categoryAttributes.attributeId,
      attributeName: attributes.name,
      isRequired: categoryAttributes.isRequired,
    })
    .from(categoryAttributes)
    .innerJoin(attributes, eq(attributes.id, categoryAttributes.attributeId))
    .where(eq(categoryAttributes.categoryId, categoryId));

  const allowedAttributeIds = new Set(
    categoryAttrs.map((attr) => attr.attributeId),
  );
  const requiredCategoryAttrs = categoryAttrs.filter(
    (attr) => attr.isRequired,
  );

  let selectedValues: Array<{
    id: string;
    value: string;
    attributeId: string | null;
    attributeName: string | null;
  }> = [];

  if (attributeValueIds.length > 0) {
    selectedValues = await db
      .select({
        id: attribute_values.id,
        value: attribute_values.value,
        attributeId: attribute_values.attributeId,
        attributeName: attributes.name,
      })
      .from(attribute_values)
      .leftJoin(attributes, eq(attributes.id, attribute_values.attributeId))
      .where(inArray(attribute_values.id, attributeValueIds));

    if (selectedValues.length !== attributeValueIds.length) {
      throw new BadRequest("One or more attribute values do not exist.");
    }

    // Ensure every value belongs to an attribute assigned to this category
    // and no two selected values belong to the same attribute
    const seenAttributeIds = new Set<string>();
    for (const val of selectedValues) {
      if (!val.attributeId) {
        throw new BadRequest(
          `Attribute value "${val.value}" is not linked to an attribute.`,
        );
      }
      if (!allowedAttributeIds.has(val.attributeId)) {
        throw new BadRequest(
          `Attribute "${val.attributeName ?? val.attributeId}" is not assigned to this product's category.`,
        );
      }
      if (seenAttributeIds.has(val.attributeId)) {
        throw new BadRequest(
          `Cannot assign multiple values for the same attribute (${val.attributeName ?? val.attributeId}).`,
        );
      }
      seenAttributeIds.add(val.attributeId);
    }

    // Verify all required attributes for the product's category are present
    for (const reqAttr of requiredCategoryAttrs) {
      if (!seenAttributeIds.has(reqAttr.attributeId)) {
        throw new BadRequest(
          `Required category attribute "${reqAttr.attributeName}" is missing.`,
        );
      }
    }
  } else if (requiredCategoryAttrs.length > 0) {
    const missingNames = requiredCategoryAttrs
      .map((a) => a.attributeName)
      .join(", ");
    throw new BadRequest(
      `Required category attribute(s) missing: ${missingNames}.`,
    );
  }

  // Check attribute combination uniqueness within this product
  const otherVariantsQuery = excludeVariantId
    ? and(eq(variants.productId, productId), ne(variants.id, excludeVariantId))
    : eq(variants.productId, productId);

  const existingVariants = await db
    .select({ id: variants.id })
    .from(variants)
    .where(otherVariantsQuery);

  if (existingVariants.length > 0) {
    const existingVariantIds = existingVariants.map((v) => v.id);
    const existingLinks = await db
      .select({
        variantId: variantAttributeValues.variantId,
        attributeValueId: variantAttributeValues.attributeValueId,
      })
      .from(variantAttributeValues)
      .where(inArray(variantAttributeValues.variantId, existingVariantIds));

    const linksByVariant = new Map<string, string[]>();
    for (const vid of existingVariantIds) {
      linksByVariant.set(vid, []);
    }
    for (const link of existingLinks) {
      const list = linksByVariant.get(link.variantId) ?? [];
      list.push(link.attributeValueId);
      linksByVariant.set(link.variantId, list);
    }

    const newComboKey = [...attributeValueIds].sort().join(",");
    for (const [, existingCombo] of linksByVariant) {
      const existingComboKey = [...existingCombo].sort().join(",");
      if (existingComboKey === newComboKey) {
        throw new ConflictError(
          "A variant with this exact attribute combination already exists for this product.",
        );
      }
    }
  }

  return selectedValues;
};

export const attachAttributesToVariants = async <
  T extends { id: string },
>(
  variantRows: T[],
) => {
  if (variantRows.length === 0) {
    return [] as Array<
      T & {
        attributeValues: Array<{
          id: string;
          value: string;
          slug: string;
          colorHex: string | null;
          imageUrl: string | null;
          attribute: {
            id: string;
            name: string;
            slug: string;
            displayType: string;
          } | null;
        }>;
      }
    >;
  }

  const variantIds = variantRows.map((v) => v.id);
  const links = await db
    .select({
      variantId: variantAttributeValues.variantId,
      id: attribute_values.id,
      value: attribute_values.value,
      slug: attribute_values.slug,
      colorHex: attribute_values.colorHex,
      imageUrl: attribute_values.imageUrl,
      attributeId: attributes.id,
      attributeName: attributes.name,
      attributeSlug: attributes.slug,
      attributeDisplayType: attributes.displayType,
    })
    .from(variantAttributeValues)
    .innerJoin(
      attribute_values,
      eq(attribute_values.id, variantAttributeValues.attributeValueId),
    )
    .leftJoin(attributes, eq(attributes.id, attribute_values.attributeId))
    .where(inArray(variantAttributeValues.variantId, variantIds))
    .orderBy(asc(attributes.sortOrder), asc(attribute_values.sortOrder));

  const mapByVariant = new Map<
    string,
    Array<{
      id: string;
      value: string;
      slug: string;
      colorHex: string | null;
      imageUrl: string | null;
      attribute: {
        id: string;
        name: string;
        slug: string;
        displayType: string;
      } | null;
    }>
  >();

  for (const row of links) {
    const list = mapByVariant.get(row.variantId) ?? [];
    list.push({
      id: row.id,
      value: row.value,
      slug: row.slug,
      colorHex: row.colorHex,
      imageUrl: row.imageUrl,
      attribute: row.attributeId
        ? {
            id: row.attributeId,
            name: row.attributeName!,
            slug: row.attributeSlug!,
            displayType: row.attributeDisplayType!,
          }
        : null,
    });
    mapByVariant.set(row.variantId, list);
  }

  return variantRows.map((v) => ({
    ...v,
    attributeValues: mapByVariant.get(v.id) ?? [],
  }));
};
