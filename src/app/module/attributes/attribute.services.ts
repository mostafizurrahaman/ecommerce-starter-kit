import { and, asc, count, eq, inArray, ne, or, sql } from "drizzle-orm";
import { File_FOLDER_NAME } from "@/app/constants/folder_name";
import { db } from "@/app/db";
import {
  attribute_values,
  attributes,
  categories,
  categoryAttributes,
  variantAttributeValues,
} from "@/app/db/schemas";
import { BadRequest, ConflictError, NotFoundError } from "@/app/errors";
import type { TMulterFile } from "@/app/interfaces/multer.types";
import { deleteFilesByUrls } from "@/app/utils/cloudinary/delete-files";
import uploadFileIntoCloudinary from "@/app/utils/cloudinary/upload-file";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import { removeUndefined } from "@/app/utils/remove-undefined";
import {
  generateValidatedSlug,
  getPgErrorCode,
  isCloudinaryUrl,
  resolveUniqueAttributeValueSlug,
  validateDisplayTypeValueFields,
} from "./attribute.utils";
import type {
  TAssignAttributeToCategoryPayload,
  TCreateAttributePayload,
  TCreateAttributeValuePayload,
  TGetAllAttributeQuery,
  TGetAttributeValuesQuery,
  TUpdateAttributePayload,
  TUpdateAttributeValuePayload,
  TUpdateCategoryAttributePayload,
} from "./attribute.validations";

// ==========================================
// Attribute Services
// ==========================================

const createAttribute = async (payload: TCreateAttributePayload) => {
  const { name, displayType, sortOrder } = payload;
  const slug = generateValidatedSlug(name, "Name");

  const [duplicate] = await db
    .select({ id: attributes.id })
    .from(attributes)
    .where(
      or(
        eq(attributes.slug, slug),
        sql`lower(${attributes.name}) = lower(${name})`,
      ),
    )
    .limit(1);

  if (duplicate) {
    throw new ConflictError("An attribute with this name already exists.");
  }

  try {
    const [attribute] = await db
      .insert(attributes)
      .values({
        name,
        slug,
        displayType,
        sortOrder,
      })
      .returning();

    return attribute;
  } catch (error) {
    if (getPgErrorCode(error) === "23505") {
      throw new ConflictError("An attribute with this name already exists.");
    }
    throw error;
  }
};

const updateAttributeById = async (
  id: string,
  payload: TUpdateAttributePayload,
) => {
  const [existingAttribute] = await db
    .select({
      id: attributes.id,
      name: attributes.name,
      slug: attributes.slug,
      displayType: attributes.displayType,
      sortOrder: attributes.sortOrder,
      attributeValuesCount: count(attribute_values.id),
    })
    .from(attributes)
    .leftJoin(attribute_values, eq(attribute_values.attributeId, attributes.id))
    .where(eq(attributes.id, id))
    .groupBy(attributes.id);

  if (!existingAttribute) {
    throw new NotFoundError("Attribute not found.");
  }

  if (
    payload.displayType !== undefined &&
    payload.displayType !== existingAttribute.displayType &&
    Number(existingAttribute.attributeValuesCount) > 0
  ) {
    throw new BadRequest(
      "Cannot change displayType while attribute values already exist.",
    );
  }

  let newSlug = existingAttribute.slug;
  if (payload.name !== undefined && payload.name !== existingAttribute.name) {
    newSlug = generateValidatedSlug(payload.name, "Name");

    const [duplicate] = await db
      .select({ id: attributes.id })
      .from(attributes)
      .where(
        and(
          ne(attributes.id, existingAttribute.id),
          or(
            eq(attributes.slug, newSlug),
            sql`lower(${attributes.name}) = lower(${payload.name})`,
          ),
        ),
      )
      .limit(1);

    if (duplicate) {
      throw new ConflictError("An attribute with this name already exists.");
    }
  }

  const updatedFields = removeUndefined(payload);

  try {
    const [updatedAttribute] = await db
      .update(attributes)
      .set({
        ...updatedFields,
        slug: newSlug,
        updatedAt: new Date(),
      })
      .where(eq(attributes.id, existingAttribute.id))
      .returning();

    return updatedAttribute;
  } catch (error) {
    if (getPgErrorCode(error) === "23505") {
      throw new ConflictError("An attribute with this name already exists.");
    }
    throw error;
  }
};

const getAttributeWithRelations = async (
  whereClause: ReturnType<typeof eq>,
) => {
  const [attribute] = await db
    .select({
      id: attributes.id,
      name: attributes.name,
      slug: attributes.slug,
      displayType: attributes.displayType,
      sortOrder: attributes.sortOrder,
      createdAt: attributes.createdAt,
      updatedAt: attributes.updatedAt,
    })
    .from(attributes)
    .where(whereClause)
    .limit(1);

  if (!attribute) {
    throw new NotFoundError("Attribute not found.");
  }

  const [values, assignedCategories] = await Promise.all([
    db
      .select({
        id: attribute_values.id,
        attributeId: attribute_values.attributeId,
        value: attribute_values.value,
        slug: attribute_values.slug,
        colorHex: attribute_values.colorHex,
        imageUrl: attribute_values.imageUrl,
        sortOrder: attribute_values.sortOrder,
        createdAt: attribute_values.createdAt,
        updatedAt: attribute_values.updatedAt,
      })
      .from(attribute_values)
      .where(eq(attribute_values.attributeId, attribute.id))
      .orderBy(
        asc(attribute_values.sortOrder),
        asc(attribute_values.createdAt),
      ),
    db
      .select({
        categoryId: categories.id,
        title: categories.title,
        slug: categories.slug,
        isRequired: categoryAttributes.isRequired,
        isFilterable: categoryAttributes.isFilterable,
        displayOrder: categoryAttributes.displayOrder,
      })
      .from(categoryAttributes)
      .innerJoin(categories, eq(categories.id, categoryAttributes.categoryId))
      .where(eq(categoryAttributes.attributeId, attribute.id))
      .orderBy(asc(categoryAttributes.displayOrder)),
  ]);

  return {
    ...attribute,
    attributeValuesCount: values.length,
    attributeValues: values,
    categories: assignedCategories,
  };
};

const getAttributeById = async (id: string) => {
  return getAttributeWithRelations(eq(attributes.id, id));
};

const getAttributeBySlug = async (slug: string) => {
  return getAttributeWithRelations(eq(attributes.slug, slug));
};

const getAllAttributes = async (query: TGetAllAttributeQuery) => {
  const { categoryId, includeValues } = query;

  const qb = new DrizzleQueryBuilder(attributes, query)
    .search([attributes.name, attributes.slug])
    .filter({
      attributeId: attributes.id,
      displayType: attributes.displayType,
    })
    .sort(
      {
        name: attributes.name,
        sortOrder: attributes.sortOrder,
        createdAt: attributes.createdAt,
        updatedAt: attributes.updatedAt,
      },
      attributes.createdAt,
    )
    .paginate(10, 100);

  if (categoryId) {
    qb.addCondition(
      inArray(
        attributes.id,
        db
          .select({ attributeId: categoryAttributes.attributeId })
          .from(categoryAttributes)
          .where(eq(categoryAttributes.categoryId, categoryId)),
      ),
    );
  }

  const { limit, where, offset, orderBy } = qb.build();

  const [rows, metaInfo] = await Promise.all([
    db
      .select({
        id: attributes.id,
        name: attributes.name,
        slug: attributes.slug,
        displayType: attributes.displayType,
        sortOrder: attributes.sortOrder,
        createdAt: attributes.createdAt,
        updatedAt: attributes.updatedAt,
        attributeValuesCount: count(attribute_values.id),
      })
      .from(attributes)
      .leftJoin(
        attribute_values,
        eq(attribute_values.attributeId, attributes.id),
      )
      .where(where)
      .groupBy(attributes.id)
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db
      .select({
        total: count(attributes.id),
      })
      .from(attributes)
      .where(where),
  ]);

  let result: Array<
    (typeof rows)[number] & {
      attributeValues?: Array<typeof attribute_values.$inferSelect>;
    }
  > = rows;

  if (includeValues && rows.length > 0) {
    const attributeIds = rows.map((row) => row.id);
    const allValues = await db
      .select()
      .from(attribute_values)
      .where(inArray(attribute_values.attributeId, attributeIds))
      .orderBy(
        asc(attribute_values.sortOrder),
        asc(attribute_values.createdAt),
      );

    const valuesByAttributeId = new Map<
      string,
      Array<typeof attribute_values.$inferSelect>
    >();

    for (const val of allValues) {
      if (!val.attributeId) continue;
      const existingList = valuesByAttributeId.get(val.attributeId) ?? [];
      existingList.push(val);
      valuesByAttributeId.set(val.attributeId, existingList);
    }

    result = rows.map((row) => ({
      ...row,
      attributeValues: valuesByAttributeId.get(row.id) ?? [],
    }));
  }

  const meta = qb.getMeta(Number(metaInfo?.[0]?.total ?? 0));

  return {
    data: result,
    meta,
  };
};

const deleteAttributeById = async (id: string) => {
  const { deletedAttribute, cloudinaryUrls } = await db.transaction(
    async (tx) => {
      const [existingAttribute] = await tx
        .select()
        .from(attributes)
        .where(eq(attributes.id, id))
        .limit(1);

      if (!existingAttribute) {
        throw new NotFoundError("Attribute not found.");
      }

      const values = await tx
        .select({
          id: attribute_values.id,
          imageUrl: attribute_values.imageUrl,
        })
        .from(attribute_values)
        .where(eq(attribute_values.attributeId, existingAttribute.id));

      const valueIds = values.map((v) => v.id);

      if (valueIds.length > 0) {
        const [usedByVariant] = await tx
          .select({ id: variantAttributeValues.id })
          .from(variantAttributeValues)
          .where(inArray(variantAttributeValues.attributeValueId, valueIds))
          .limit(1);

        if (usedByVariant) {
          throw new BadRequest(
            "Cannot delete attribute because one or more of its values are used by product variants.",
          );
        }
      }

      let deleted: typeof existingAttribute | undefined;
      try {
        [deleted] = await tx
          .delete(attributes)
          .where(eq(attributes.id, existingAttribute.id))
          .returning();
      } catch (error) {
        if (getPgErrorCode(error) === "23503") {
          throw new BadRequest(
            "Cannot delete attribute because one or more of its values are referenced by existing records.",
          );
        }
        throw error;
      }

      const urls = values
        .map((v) => v.imageUrl)
        .filter((url): url is string => isCloudinaryUrl(url));

      return {
        deletedAttribute: deleted ?? existingAttribute,
        cloudinaryUrls: urls,
      };
    },
  );

  if (cloudinaryUrls.length > 0) {
    deleteFilesByUrls(cloudinaryUrls).catch((err) => {
      console.error("Failed to delete attribute swatch images:", err);
    });
  }

  return deletedAttribute;
};

// ==========================================
// Attribute Value Services
// ==========================================

const createAttributeValue = async (
  attributeId: string,
  payload: TCreateAttributeValuePayload,
  file?: TMulterFile,
) => {
  const [parentAttribute] = await db
    .select()
    .from(attributes)
    .where(eq(attributes.id, attributeId))
    .limit(1);

  if (!parentAttribute) {
    throw new NotFoundError("Attribute not found.");
  }

  validateDisplayTypeValueFields(parentAttribute.displayType, {
    colorHex: payload.colorHex,
    imageUrl: payload.imageUrl,
    hasFile: Boolean(file),
  });

  const slug = await resolveUniqueAttributeValueSlug(
    parentAttribute.id,
    parentAttribute.slug,
    payload.value,
  );

  let finalImageUrl: string | null =
    parentAttribute.displayType === "image_swatch"
      ? (payload.imageUrl ?? null)
      : null;
  let uploadedUrl: string | null = null;

  try {
    if (file && parentAttribute.displayType === "image_swatch") {
      const uploadedImage = await uploadFileIntoCloudinary(
        file,
        File_FOLDER_NAME.ATTRIBUTE_IMAGES,
      );
      if (uploadedImage?.secure_url) {
        uploadedUrl = uploadedImage.secure_url;
        finalImageUrl = uploadedImage.secure_url;
      }
    }

    const [createdValue] = await db
      .insert(attribute_values)
      .values({
        attributeId: parentAttribute.id,
        value: payload.value,
        slug,
        colorHex:
          parentAttribute.displayType === "color_swatch"
            ? (payload.colorHex ?? null)
            : null,
        imageUrl: finalImageUrl,
        sortOrder: payload.sortOrder,
      })
      .returning();

    return createdValue;
  } catch (error) {
    if (uploadedUrl) {
      deleteFilesByUrls([uploadedUrl]).catch((err) => {
        console.error("Failed to delete uploaded attribute value image:", err);
      });
    }
    if (getPgErrorCode(error) === "23505") {
      throw new ConflictError("This attribute value already exists.");
    }
    throw error;
  }
};

const getAttributeValuesByAttributeId = async (
  attributeId: string,
  query: TGetAttributeValuesQuery,
) => {
  const [attribute] = await db
    .select({ id: attributes.id })
    .from(attributes)
    .where(eq(attributes.id, attributeId))
    .limit(1);

  if (!attribute) {
    throw new NotFoundError("Attribute not found.");
  }

  const qb = new DrizzleQueryBuilder(attribute_values, query)
    .addCondition(eq(attribute_values.attributeId, attributeId))
    .search([attribute_values.value, attribute_values.slug])
    .sort(
      {
        value: attribute_values.value,
        sortOrder: attribute_values.sortOrder,
        createdAt: attribute_values.createdAt,
        updatedAt: attribute_values.updatedAt,
      },
      attribute_values.sortOrder,
    )
    .paginate(20, 100);

  const { limit, where, offset, orderBy } = qb.build();

  const [rows, metaInfo] = await Promise.all([
    db
      .select()
      .from(attribute_values)
      .where(where)
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db
      .select({ total: count(attribute_values.id) })
      .from(attribute_values)
      .where(where),
  ]);

  const meta = qb.getMeta(Number(metaInfo?.[0]?.total ?? 0));

  return {
    data: rows,
    meta,
  };
};

const getAttributeValueById = async (valueId: string) => {
  const [row] = await db
    .select({
      id: attribute_values.id,
      attributeId: attribute_values.attributeId,
      value: attribute_values.value,
      slug: attribute_values.slug,
      colorHex: attribute_values.colorHex,
      imageUrl: attribute_values.imageUrl,
      sortOrder: attribute_values.sortOrder,
      createdAt: attribute_values.createdAt,
      updatedAt: attribute_values.updatedAt,
      attribute: {
        id: attributes.id,
        name: attributes.name,
        slug: attributes.slug,
        displayType: attributes.displayType,
      },
    })
    .from(attribute_values)
    .leftJoin(attributes, eq(attributes.id, attribute_values.attributeId))
    .where(eq(attribute_values.id, valueId))
    .limit(1);

  if (!row) {
    throw new NotFoundError("Attribute value not found.");
  }

  return row;
};

const updateAttributeValueById = async (
  valueId: string,
  payload: TUpdateAttributeValuePayload,
  file?: TMulterFile,
) => {
  const hasBodyFields = Object.values(payload).some((v) => v !== undefined);
  if (!hasBodyFields && !file) {
    throw new BadRequest("At least one field or image must be provided.");
  }

  const [existing] = await db
    .select({
      id: attribute_values.id,
      attributeId: attribute_values.attributeId,
      value: attribute_values.value,
      slug: attribute_values.slug,
      colorHex: attribute_values.colorHex,
      imageUrl: attribute_values.imageUrl,
      sortOrder: attribute_values.sortOrder,
      parentAttributeId: attributes.id,
      parentAttributeSlug: attributes.slug,
      parentDisplayType: attributes.displayType,
    })
    .from(attribute_values)
    .innerJoin(attributes, eq(attributes.id, attribute_values.attributeId))
    .where(eq(attribute_values.id, valueId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Attribute value not found.");
  }

  const nextColorHex =
    payload.colorHex !== undefined ? payload.colorHex : existing.colorHex;
  const nextImageUrl =
    payload.imageUrl !== undefined ? payload.imageUrl : existing.imageUrl;

  validateDisplayTypeValueFields(existing.parentDisplayType, {
    colorHex: nextColorHex,
    imageUrl: nextImageUrl,
    hasFile: Boolean(file),
  });

  let nextSlug = existing.slug;
  if (payload.value !== undefined && payload.value !== existing.value) {
    nextSlug = await resolveUniqueAttributeValueSlug(
      existing.parentAttributeId,
      existing.parentAttributeSlug,
      payload.value,
      existing.id,
    );
  }

  let finalImageUrl = nextImageUrl;
  let uploadedUrl: string | null = null;
  const oldImageUrlToDelete: string | null =
    (file || payload.imageUrl !== undefined) &&
    isCloudinaryUrl(existing.imageUrl) &&
    existing.imageUrl !== payload.imageUrl
      ? existing.imageUrl
      : null;

  try {
    if (file && existing.parentDisplayType === "image_swatch") {
      const uploadedImage = await uploadFileIntoCloudinary(
        file,
        File_FOLDER_NAME.ATTRIBUTE_IMAGES,
      );
      if (uploadedImage?.secure_url) {
        uploadedUrl = uploadedImage.secure_url;
        finalImageUrl = uploadedImage.secure_url;
      }
    }

    const updatedFields = removeUndefined(payload);

    const [updatedValue] = await db
      .update(attribute_values)
      .set({
        ...updatedFields,
        slug: nextSlug,
        colorHex:
          existing.parentDisplayType === "color_swatch" ? nextColorHex : null,
        imageUrl:
          existing.parentDisplayType === "image_swatch" ? finalImageUrl : null,
        updatedAt: new Date(),
      })
      .where(eq(attribute_values.id, existing.id))
      .returning();

    if (oldImageUrlToDelete) {
      deleteFilesByUrls([oldImageUrlToDelete]).catch((err) => {
        console.error("Failed to delete old attribute value image:", err);
      });
    }

    return updatedValue;
  } catch (error) {
    if (uploadedUrl) {
      deleteFilesByUrls([uploadedUrl]).catch((err) => {
        console.error("Failed to delete uploaded attribute value image:", err);
      });
    }
    if (getPgErrorCode(error) === "23505") {
      throw new ConflictError("This attribute value already exists.");
    }
    throw error;
  }
};

const deleteAttributeValueById = async (valueId: string) => {
  const deletedValue = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(attribute_values)
      .where(eq(attribute_values.id, valueId))
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Attribute value not found.");
    }

    const [usedByVariant] = await tx
      .select({ id: variantAttributeValues.id })
      .from(variantAttributeValues)
      .where(eq(variantAttributeValues.attributeValueId, existing.id))
      .limit(1);

    if (usedByVariant) {
      throw new BadRequest(
        "Cannot delete attribute value because it is used by one or more product variants.",
      );
    }

    try {
      const [deleted] = await tx
        .delete(attribute_values)
        .where(eq(attribute_values.id, existing.id))
        .returning();

      return deleted ?? existing;
    } catch (error) {
      if (getPgErrorCode(error) === "23503") {
        throw new BadRequest(
          "Cannot delete attribute value because it is used by one or more product variants.",
        );
      }
      throw error;
    }
  });

  if (isCloudinaryUrl(deletedValue.imageUrl)) {
    deleteFilesByUrls([deletedValue.imageUrl]).catch((err) => {
      console.error("Failed to delete attribute value image:", err);
    });
  }

  return deletedValue;
};

// ==========================================
// Category-Attribute Assignment Services
// ==========================================

const assignAttributeToCategory = async (
  attributeId: string,
  payload: TAssignAttributeToCategoryPayload,
) => {
  const { categoryId, isRequired, isFilterable, displayOrder } = payload;

  const [[attribute], [category]] = await Promise.all([
    db
      .select({ id: attributes.id })
      .from(attributes)
      .where(eq(attributes.id, attributeId))
      .limit(1),
    db
      .select({ id: categories.id, status: categories.status })
      .from(categories)
      .where(eq(categories.id, categoryId))
      .limit(1),
  ]);

  if (!attribute) {
    throw new NotFoundError("Attribute not found.");
  }

  if (!category) {
    throw new NotFoundError("Category not found.");
  }

  if (category.status === "archived") {
    throw new BadRequest("Cannot assign attributes to an archived category.");
  }

  const [existingAssignment] = await db
    .select({ id: categoryAttributes.id })
    .from(categoryAttributes)
    .where(
      and(
        eq(categoryAttributes.categoryId, categoryId),
        eq(categoryAttributes.attributeId, attributeId),
      ),
    )
    .limit(1);

  if (existingAssignment) {
    throw new ConflictError(
      "This attribute is already assigned to the category.",
    );
  }

  try {
    const [assignment] = await db
      .insert(categoryAttributes)
      .values({
        categoryId,
        attributeId,
        isRequired,
        isFilterable,
        displayOrder,
      })
      .returning();

    return assignment;
  } catch (error) {
    if (getPgErrorCode(error) === "23505") {
      throw new ConflictError(
        "This attribute is already assigned to the category.",
      );
    }
    throw error;
  }
};

const getAttributesByCategoryId = async (categoryId: string) => {
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);

  if (!category) {
    throw new NotFoundError("Category not found.");
  }

  const rows = await db
    .select({
      assignmentId: categoryAttributes.id,
      categoryId: categoryAttributes.categoryId,
      attributeId: attributes.id,
      name: attributes.name,
      slug: attributes.slug,
      displayType: attributes.displayType,
      sortOrder: attributes.sortOrder,
      isRequired: categoryAttributes.isRequired,
      isFilterable: categoryAttributes.isFilterable,
      displayOrder: categoryAttributes.displayOrder,
    })
    .from(categoryAttributes)
    .innerJoin(attributes, eq(attributes.id, categoryAttributes.attributeId))
    .where(eq(categoryAttributes.categoryId, categoryId))
    .orderBy(
      asc(categoryAttributes.displayOrder),
      asc(attributes.sortOrder),
    );

  if (rows.length === 0) {
    return [];
  }

  const attributeIds = rows.map((r) => r.attributeId);
  const values = await db
    .select()
    .from(attribute_values)
    .where(inArray(attribute_values.attributeId, attributeIds))
    .orderBy(asc(attribute_values.sortOrder), asc(attribute_values.createdAt));

  const valuesMap = new Map<
    string,
    Array<typeof attribute_values.$inferSelect>
  >();
  for (const val of values) {
    if (!val.attributeId) continue;
    const list = valuesMap.get(val.attributeId) ?? [];
    list.push(val);
    valuesMap.set(val.attributeId, list);
  }

  return rows.map((row) => ({
    ...row,
    attributeValues: valuesMap.get(row.attributeId) ?? [],
  }));
};

const updateCategoryAttribute = async (
  attributeId: string,
  categoryId: string,
  payload: TUpdateCategoryAttributePayload,
) => {
  const [existing] = await db
    .select()
    .from(categoryAttributes)
    .where(
      and(
        eq(categoryAttributes.attributeId, attributeId),
        eq(categoryAttributes.categoryId, categoryId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Category attribute assignment not found.");
  }

  const updatedFields = removeUndefined(payload);

  const [updated] = await db
    .update(categoryAttributes)
    .set({
      ...updatedFields,
      updatedAt: new Date(),
    })
    .where(eq(categoryAttributes.id, existing.id))
    .returning();

  return updated;
};

const removeAttributeFromCategory = async (
  attributeId: string,
  categoryId: string,
) => {
  const [deleted] = await db
    .delete(categoryAttributes)
    .where(
      and(
        eq(categoryAttributes.attributeId, attributeId),
        eq(categoryAttributes.categoryId, categoryId),
      ),
    )
    .returning();

  if (!deleted) {
    throw new NotFoundError("Category attribute assignment not found.");
  }

  return deleted;
};

export const attributeServices = {
  createAttribute,
  updateAttributeById,
  getAttributeById,
  getAttributeBySlug,
  getAllAttributes,
  deleteAttributeById,
  createAttributeValue,
  getAttributeValuesByAttributeId,
  getAttributeValueById,
  updateAttributeValueById,
  deleteAttributeValueById,
  assignAttributeToCategory,
  getAttributesByCategoryId,
  updateCategoryAttribute,
  removeAttributeFromCategory,
};
