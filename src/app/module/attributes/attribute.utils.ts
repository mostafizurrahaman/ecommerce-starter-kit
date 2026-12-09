import { and, eq, ne, or, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/app/db";
import { attribute_values, type displayAttributeTypes } from "@/app/db/schemas";
import { BadRequest, ConflictError } from "@/app/errors";
import { generateSlug } from "@/app/utils";

type TDisplayType = (typeof displayAttributeTypes)[number];

export const generateValidatedSlug = (text: string, fieldName = "Name") => {
  const slug = generateSlug(text)?.trim().toLowerCase();

  if (!slug) {
    throw new BadRequest(
      `${fieldName} must contain alphanumeric characters to generate a valid slug.`,
    );
  }

  return slug.slice(0, 120);
};

export const isCloudinaryUrl = (url: string | null | undefined): url is string =>
  typeof url === "string" &&
  url.includes("res.cloudinary.com") &&
  url.includes("/upload/");

export const validateDisplayTypeValueFields = (
  displayType: TDisplayType,
  fields: {
    colorHex?: string | null;
    imageUrl?: string | null;
    hasFile?: boolean;
  },
) => {
  const { colorHex, imageUrl, hasFile = false } = fields;

  if (displayType === "text") {
    if (colorHex || imageUrl || hasFile) {
      throw new BadRequest(
        "Text attributes cannot have a colorHex or swatch image.",
      );
    }
    return;
  }

  if (displayType === "color_swatch") {
    if (imageUrl || hasFile) {
      throw new BadRequest(
        "Color swatch attributes cannot have an image or imageUrl.",
      );
    }
    if (!colorHex) {
      throw new BadRequest(
        "Color hex is required for color_swatch attribute values.",
      );
    }
    return;
  }

  if (displayType === "image_swatch") {
    if (colorHex) {
      throw new BadRequest(
        "Image swatch attributes cannot have a colorHex.",
      );
    }
    if (!imageUrl && !hasFile) {
      throw new BadRequest(
        "An image file or imageUrl is required for image_swatch attribute values.",
      );
    }
  }
};

export const resolveUniqueAttributeValueSlug = async (
  attributeId: string,
  attributeSlug: string,
  value: string,
  excludeValueId?: string,
) => {
  const baseSlug = generateValidatedSlug(value, "Value");

  // 1. Check duplicate value (case-insensitive) or slug within the same attribute
  const sameAttributeConditions = [
    eq(attribute_values.attributeId, attributeId),
    or(
      eq(attribute_values.slug, baseSlug),
      sql`lower(${attribute_values.value}) = lower(${value})`,
    ),
  ];

  if (excludeValueId) {
    sameAttributeConditions.push(ne(attribute_values.id, excludeValueId));
  }

  const [duplicateInAttribute] = await db
    .select({ id: attribute_values.id })
    .from(attribute_values)
    .where(and(...sameAttributeConditions))
    .limit(1);

  if (duplicateInAttribute) {
    throw new ConflictError("This value already exists for this attribute.");
  }

  // 2. Check if baseSlug is already taken by another attribute's value
  const globalSlugConditions = [eq(attribute_values.slug, baseSlug)];
  if (excludeValueId) {
    globalSlugConditions.push(ne(attribute_values.id, excludeValueId));
  }

  const [existingGlobalSlug] = await db
    .select({ id: attribute_values.id })
    .from(attribute_values)
    .where(and(...globalSlugConditions))
    .limit(1);

  if (!existingGlobalSlug) {
    return baseSlug;
  }

  // 3. Disambiguate using attribute slug, then short random suffix if still taken
  const scopedSlug = `${attributeSlug}-${baseSlug}`.slice(0, 120);
  const scopedSlugConditions = [eq(attribute_values.slug, scopedSlug)];
  if (excludeValueId) {
    scopedSlugConditions.push(ne(attribute_values.id, excludeValueId));
  }

  const [existingScopedSlug] = await db
    .select({ id: attribute_values.id })
    .from(attribute_values)
    .where(and(...scopedSlugConditions))
    .limit(1);

  if (!existingScopedSlug) {
    return scopedSlug;
  }

  const suffix = nanoid(6).toLowerCase();
  const maxPrefixLen = 120 - suffix.length - 1;
  return `${scopedSlug.slice(0, maxPrefixLen)}-${suffix}`;
};

export const getPgErrorCode = (error: unknown): string | undefined => {
  if (!error || typeof error !== "object") return undefined;
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  if (typeof err.code === "string") return err.code;
  if (err.cause && typeof err.cause.code === "string") return err.cause.code;
  return undefined;
};
