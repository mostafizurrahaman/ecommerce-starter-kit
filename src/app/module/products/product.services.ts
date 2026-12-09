import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lte,
  ne,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import { File_FOLDER_NAME } from "@/app/constants/folder_name";
import { db } from "@/app/db";
import {
  brands,
  categories,
  orderItems,
  productImages,
  products,
  variantAttributeValues,
  variants,
} from "@/app/db/schemas";
import { BadRequest, ConflictError, NotFoundError } from "@/app/errors";
import type { IProductFiles } from "@/app/interfaces/file.types";
import type { TMulterFile } from "@/app/interfaces/multer.types";
import { deleteFilesByUrls } from "@/app/utils/cloudinary/delete-files";
import uploadFileIntoCloudinary from "@/app/utils/cloudinary/upload-file";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import { removeUndefined } from "@/app/utils/remove-undefined";
import {
  attachAttributesToVariants,
  formatMoney,
  generateValidatedProductSlug,
  getPgConstraintCode,
  isCloudinaryUploadUrl,
  sanitizeProductDescription,
  validateCategoryAndBrand,
  validateVariantAttributes,
} from "./product.utils";
import type {
  TCreateProductPayload,
  TCreateVariantPayload,
  TGetAllActiveProductsQuery,
  TGetAllProductsQuery,
  TGetProductVariantsQuery,
  TUpdateProductImagePayload,
  TUpdateProductPayload,
  TUpdateProductStatusPayload,
  TUpdateVariantPayload,
  TUploadProductImagesPayload,
} from "./product.validations";

// ==========================================
// Product Services
// ==========================================

const createProduct = async (
  payload: TCreateProductPayload,
  files: IProductFiles,
  createdByUserId: string,
) => {
  const {
    title,
    shortDescription,
    description,
    categoryId,
    brandId,
    thumbnailAltText,
    price,
    originalPrice,
    hasVariants,
    specifications,
    metaTitle,
    metaDescription,
  } = payload;

  await validateCategoryAndBrand(categoryId, brandId);

  const slug = generateValidatedProductSlug(title, "Title");
  const [duplicate] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.slug, slug))
    .limit(1);

  if (duplicate) {
    throw new ConflictError("A product with this title/slug already exists.");
  }

  const newUrls: string[] = [];
  let thumbnailUrl: string | null = null;
  let ogImageUrl: string | null = null;
  const thumbnailFile = files?.thumbnailImage?.[0];
  const ogImageFile = files?.ogImage?.[0];

  try {
    if (thumbnailFile) {
      const uploaded = await uploadFileIntoCloudinary(
        thumbnailFile,
        File_FOLDER_NAME.PRODUCT_IMAGES,
      );
      if (uploaded?.secure_url) {
        newUrls.push(uploaded.secure_url);
        thumbnailUrl = uploaded.secure_url;
      }
    }

    if (ogImageFile) {
      const uploaded = await uploadFileIntoCloudinary(
        ogImageFile,
        File_FOLDER_NAME.PRODUCT_IMAGES,
      );
      if (uploaded?.secure_url) {
        newUrls.push(uploaded.secure_url);
        ogImageUrl = uploaded.secure_url;
      }
    }

    const sanitizedDescription = sanitizeProductDescription(description);

    const [createdProduct] = await db
      .insert(products)
      .values({
        createdBy: createdByUserId,
        title,
        slug,
        shortDescription: shortDescription ?? null,
        description: sanitizedDescription ?? null,
        categoryId,
        brandId: brandId ?? null,
        thumbnailUrl,
        thumbnailAltText: thumbnailUrl ? (thumbnailAltText ?? null) : null,
        price: formatMoney(price),
        originalPrice:
          originalPrice !== undefined && originalPrice !== null
            ? formatMoney(originalPrice)
            : null,
        hasVariants,
        specifications: specifications ?? null,
        status: "draft",
        isFeatured: false,
        metaTitle: metaTitle ?? null,
        metaDescription: metaDescription ?? null,
        ogImageUrl,
      })
      .returning();

    return createdProduct;
  } catch (error) {
    if (newUrls.length > 0) {
      deleteFilesByUrls(newUrls).catch((err) => {
        console.error("Failed to delete uploaded product files:", err);
      });
    }
    if (getPgConstraintCode(error) === "23505") {
      throw new ConflictError("A product with this title/slug already exists.");
    }
    throw error;
  }
};

const updateProductById = async (
  id: string,
  payload: TUpdateProductPayload,
  files: IProductFiles,
) => {
  const hasBodyFields = Object.values(payload).some((v) => v !== undefined);
  const hasFiles = Boolean(files?.thumbnailImage?.[0] || files?.ogImage?.[0]);

  if (!hasBodyFields && !hasFiles) {
    throw new BadRequest("At least one field or image must be provided.");
  }

  const [existing] = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Product not found.");
  }

  // Validate title & slug uniqueness
  let nextSlug = existing.slug;
  if (payload.title !== undefined && payload.title !== existing.title) {
    nextSlug = generateValidatedProductSlug(payload.title, "Title");
    const [duplicate] = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.slug, nextSlug), ne(products.id, existing.id)))
      .limit(1);

    if (duplicate) {
      throw new ConflictError("A product with this title/slug already exists.");
    }
  }

  // Validate categoryId / brandId if changed
  const categoryChanged =
    payload.categoryId !== undefined &&
    payload.categoryId !== existing.categoryId;
  const brandChanged =
    payload.brandId !== undefined && payload.brandId !== existing.brandId;

  if (categoryChanged || (brandChanged && payload.brandId)) {
    await validateCategoryAndBrand(
      categoryChanged ? payload.categoryId : undefined,
      brandChanged ? payload.brandId : undefined,
    );
  }

  // Validate price vs originalPrice consistency against merged values
  const nextPrice =
    payload.price !== undefined ? payload.price : Number(existing.price);
  const nextOriginalPrice =
    payload.originalPrice !== undefined
      ? payload.originalPrice
      : existing.originalPrice !== null
        ? Number(existing.originalPrice)
        : null;

  if (nextOriginalPrice !== null && nextOriginalPrice < nextPrice) {
    throw new BadRequest("Original price cannot be less than selling price.");
  }

  // Guard disabling hasVariants when multiple or attribute-linked variants exist
  if (payload.hasVariants === false && existing.hasVariants === true) {
    const existingVariants = await db
      .select({ id: variants.id })
      .from(variants)
      .where(eq(variants.productId, existing.id));

    if (existingVariants.length > 1) {
      throw new BadRequest(
        "Cannot disable hasVariants while the product has multiple variants.",
      );
    }

    if (existingVariants.length === 1) {
      const [linkedAttr] = await db
        .select({ id: variantAttributeValues.id })
        .from(variantAttributeValues)
        .where(eq(variantAttributeValues.variantId, existingVariants[0]!.id))
        .limit(1);

      if (linkedAttr) {
        throw new BadRequest(
          "Cannot disable hasVariants while a variant is linked to attribute values.",
        );
      }
    }
  }

  const newUrls: string[] = [];
  const oldUrls: string[] = [];
  let thumbnailUrl = existing.thumbnailUrl;
  let ogImageUrl = existing.ogImageUrl;

  const thumbnailFile = files?.thumbnailImage?.[0];
  const ogImageFile = files?.ogImage?.[0];

  try {
    if (thumbnailFile) {
      const uploaded = await uploadFileIntoCloudinary(
        thumbnailFile,
        File_FOLDER_NAME.PRODUCT_IMAGES,
      );
      if (uploaded?.secure_url) {
        if (isCloudinaryUploadUrl(existing.thumbnailUrl)) {
          oldUrls.push(existing.thumbnailUrl);
        }
        newUrls.push(uploaded.secure_url);
        thumbnailUrl = uploaded.secure_url;
      }
    }

    if (ogImageFile) {
      const uploaded = await uploadFileIntoCloudinary(
        ogImageFile,
        File_FOLDER_NAME.PRODUCT_IMAGES,
      );
      if (uploaded?.secure_url) {
        if (isCloudinaryUploadUrl(existing.ogImageUrl)) {
          oldUrls.push(existing.ogImageUrl);
        }
        newUrls.push(uploaded.secure_url);
        ogImageUrl = uploaded.secure_url;
      }
    }

    const { price, originalPrice, description, ...restPayload } = payload;
    const cleanedRest = removeUndefined(restPayload);

    const updateSet: Partial<typeof products.$inferInsert> = {
      ...cleanedRest,
      slug: nextSlug,
      thumbnailUrl,
      ogImageUrl,
      updatedAt: new Date(),
    };

    if (price !== undefined) {
      updateSet.price = formatMoney(price);
    }
    if (originalPrice !== undefined) {
      updateSet.originalPrice =
        originalPrice !== null ? formatMoney(originalPrice) : null;
    }
    if (description !== undefined) {
      updateSet.description = sanitizeProductDescription(description) ?? null;
    }

    const [updatedProduct] = await db
      .update(products)
      .set(updateSet)
      .where(eq(products.id, existing.id))
      .returning();

    if (oldUrls.length > 0) {
      deleteFilesByUrls(oldUrls).catch((err) => {
        console.error("Failed to delete old product images:", err);
      });
    }

    return updatedProduct;
  } catch (error) {
    if (newUrls.length > 0) {
      deleteFilesByUrls(newUrls).catch((err) => {
        console.error("Failed to delete newly uploaded product images:", err);
      });
    }
    if (getPgConstraintCode(error) === "23505") {
      throw new ConflictError("A product with this title/slug already exists.");
    }
    throw error;
  }
};

const getProductDetails = async (
  whereClause: ReturnType<typeof eq> | ReturnType<typeof and>,
  activeVariantsOnly: boolean,
) => {
  const [row] = await db
    .select({
      product: products,
      category: {
        id: categories.id,
        title: categories.title,
        slug: categories.slug,
        status: categories.status,
      },
      brand: {
        id: brands.id,
        name: brands.name,
        slug: brands.slug,
        status: brands.status,
      },
    })
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .leftJoin(brands, eq(brands.id, products.brandId))
    .where(whereClause)
    .limit(1);

  if (!row) {
    throw new NotFoundError("Product not found.");
  }

  const variantWhere = activeVariantsOnly
    ? and(eq(variants.productId, row.product.id), eq(variants.isActive, true))
    : eq(variants.productId, row.product.id);

  const [images, productVariants] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, row.product.id))
      .orderBy(
        desc(productImages.isPrimary),
        asc(productImages.displayOrder),
        asc(productImages.createdAt),
      ),
    db
      .select()
      .from(variants)
      .where(variantWhere)
      .orderBy(
        desc(variants.isDefault),
        asc(variants.displayOrder),
        asc(variants.createdAt),
      ),
  ]);

  const variantsWithAttributes =
    await attachAttributesToVariants(productVariants);

  return {
    ...row.product,
    category: row.category,
    brand: row.brand?.id ? row.brand : null,
    images,
    variants: variantsWithAttributes,
  };
};

const getProductById = async (id: string) => {
  return getProductDetails(eq(products.id, id), false);
};

const getProductBySlug = async (slug: string) => {
  return getProductDetails(
    and(eq(products.slug, slug), eq(products.status, "active")),
    true,
  );
};

const getAllProducts = async (query: TGetAllProductsQuery) => {
  const { minPrice, maxPrice, inStock, attributeValueIds } = query;

  const qb = new DrizzleQueryBuilder(products, query)
    .search([products.title, products.slug, products.shortDescription])
    .filter({
      categoryId: products.categoryId,
      brandId: products.brandId,
      status: products.status,
      isFeatured: products.isFeatured,
      hasVariants: products.hasVariants,
    })
    .sort(
      {
        title: products.title,
        price: products.price,
        status: products.status,
        isFeatured: products.isFeatured,
        totalSold: products.totalSold,
        avgRating: products.avgRating,
        publishedAt: products.publishedAt,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      },
      products.createdAt,
    )
    .paginate(10, 100);

  if (minPrice !== undefined) {
    qb.addCondition(gte(products.price, formatMoney(minPrice)));
  }

  if (maxPrice !== undefined) {
    qb.addCondition(lte(products.price, formatMoney(maxPrice)));
  }

  if (inStock !== undefined) {
    const inStockSubquery = db
      .select({ productId: variants.productId })
      .from(variants)
      .where(and(eq(variants.isActive, true), gt(variants.stockQuantity, 0)));

    qb.addCondition(
      inStock
        ? inArray(products.id, inStockSubquery)
        : notInArray(products.id, inStockSubquery),
    );
  }

  if (attributeValueIds && attributeValueIds.length > 0) {
    const attrSubquery = db
      .select({ productId: variants.productId })
      .from(variants)
      .innerJoin(
        variantAttributeValues,
        eq(variantAttributeValues.variantId, variants.id),
      )
      .where(
        and(
          eq(variants.isActive, true),
          inArray(variantAttributeValues.attributeValueId, attributeValueIds),
        ),
      );

    qb.addCondition(inArray(products.id, attrSubquery));
  }

  const { limit, offset, orderBy, where } = qb.build();

  const [rows, metaInfo] = await Promise.all([
    db
      .select({
        id: products.id,
        title: products.title,
        slug: products.slug,
        shortDescription: products.shortDescription,
        thumbnailUrl: products.thumbnailUrl,
        thumbnailAltText: products.thumbnailAltText,
        price: products.price,
        originalPrice: products.originalPrice,
        hasVariants: products.hasVariants,
        status: products.status,
        isFeatured: products.isFeatured,
        avgRating: products.avgRating,
        reviewCount: products.reviewCount,
        totalSold: products.totalSold,
        publishedAt: products.publishedAt,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        category: {
          id: categories.id,
          title: categories.title,
          slug: categories.slug,
        },
        brand: {
          id: brands.id,
          name: brands.name,
          slug: brands.slug,
        },
        variantsCount: count(variants.id),
        totalStock: sql<number>`coalesce(sum(case when ${variants.isActive} then ${variants.stockQuantity} else 0 end), 0)::int`,
      })
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .leftJoin(brands, eq(brands.id, products.brandId))
      .leftJoin(variants, eq(variants.productId, products.id))
      .where(where)
      .groupBy(products.id, categories.id, brands.id)
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db.select({ total: count(products.id) }).from(products).where(where),
  ]);

  const result = rows.map((row) => ({
    ...row,
    brand: row.brand?.id ? row.brand : null,
  }));

  const meta = qb.getMeta(Number(metaInfo?.[0]?.total ?? 0));

  return {
    data: result,
    meta,
  };
};

const getAllActiveProducts = async (query: TGetAllActiveProductsQuery) => {
  return getAllProducts({
    ...query,
    status: "active",
  });
};

const updateProductStatusById = async (
  id: string,
  nextStatus: TUpdateProductStatusPayload["status"],
) => {
  const [product] = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  if (!product) {
    throw new NotFoundError("Product not found.");
  }

  if (product.status === nextStatus) {
    throw new BadRequest(`Product is already marked as ${product.status}.`);
  }

  const updateData: Partial<typeof products.$inferInsert> = {
    status: nextStatus,
    updatedAt: new Date(),
  };

  if (nextStatus === "active") {
    await validateCategoryAndBrand(product.categoryId, product.brandId);

    const [activeVariant] = await db
      .select({ id: variants.id })
      .from(variants)
      .where(and(eq(variants.productId, product.id), eq(variants.isActive, true)))
      .limit(1);

    if (!activeVariant) {
      throw new BadRequest(
        "Product must have at least one active variant before it can be activated.",
      );
    }

    updateData.publishedAt = product.publishedAt ?? new Date();
  } else {
    updateData.isFeatured = false;
  }

  const [updated] = await db
    .update(products)
    .set(updateData)
    .where(eq(products.id, product.id))
    .returning();

  return updated;
};

const toggleProductFeatured = async (id: string) => {
  const [product] = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  if (!product) {
    throw new NotFoundError("Product not found.");
  }

  const nextFeatured = !product.isFeatured;

  if (nextFeatured && product.status !== "active") {
    throw new BadRequest("Only active products can be marked as featured.");
  }

  const [updated] = await db
    .update(products)
    .set({
      isFeatured: nextFeatured,
      updatedAt: new Date(),
    })
    .where(eq(products.id, product.id))
    .returning();

  return updated;
};

const deleteProductById = async (id: string) => {
  const { deletedProduct, cloudinaryUrls } = await db.transaction(
    async (tx) => {
      const [existing] = await tx
        .select()
        .from(products)
        .where(eq(products.id, id))
        .limit(1);

      if (!existing) {
        throw new NotFoundError("Product not found.");
      }

      if (existing.status === "active") {
        throw new BadRequest(
          "Active products cannot be deleted. Deactivate or archive it first.",
        );
      }

      if (existing.totalSold > 0) {
        throw new BadRequest(
          "Cannot delete a product with sales history. Archive it instead.",
        );
      }

      const productVariants = await tx
        .select({ id: variants.id })
        .from(variants)
        .where(eq(variants.productId, existing.id));

      if (productVariants.length > 0) {
        const variantIds = productVariants.map((v) => v.id);
        const [usedInOrder] = await tx
          .select({ id: orderItems.id })
          .from(orderItems)
          .where(inArray(orderItems.variantId, variantIds))
          .limit(1);

        if (usedInOrder) {
          throw new BadRequest(
            "Cannot delete product because its variants are referenced in existing orders. Archive it instead.",
          );
        }
      }

      const images = await tx
        .select({ imageUrl: productImages.imageUrl })
        .from(productImages)
        .where(eq(productImages.productId, existing.id));

      const urls = [
        existing.thumbnailUrl,
        existing.ogImageUrl,
        ...images.map((img) => img.imageUrl),
      ].filter((url): url is string => isCloudinaryUploadUrl(url));

      const [deleted] = await tx
        .delete(products)
        .where(eq(products.id, existing.id))
        .returning();

      return {
        deletedProduct: deleted ?? existing,
        cloudinaryUrls: urls,
      };
    },
  );

  if (cloudinaryUrls.length > 0) {
    deleteFilesByUrls(cloudinaryUrls).catch((err) => {
      console.error("Failed to delete product Cloudinary images:", err);
    });
  }

  return deletedProduct;
};

// ==========================================
// Variant Services
// ==========================================

const createVariant = async (
  productId: string,
  payload: TCreateVariantPayload,
) => {
  const [product] = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) {
    throw new NotFoundError("Product not found.");
  }

  const existingVariants = await db
    .select({ id: variants.id, isDefault: variants.isDefault })
    .from(variants)
    .where(eq(variants.productId, product.id));

  if (!product.hasVariants && existingVariants.length >= 1) {
    throw new BadRequest(
      "Cannot add multiple variants when hasVariants is disabled on this product.",
    );
  }

  if (product.hasVariants && payload.attributeValueIds.length === 0) {
    throw new BadRequest(
      "At least one attribute value is required for a variant when hasVariants is enabled.",
    );
  }

  if (!payload.isActive && payload.isDefault) {
    throw new BadRequest("An inactive variant cannot be marked as default.");
  }

  const [duplicateSku] = await db
    .select({ id: variants.id })
    .from(variants)
    .where(eq(variants.sku, payload.sku))
    .limit(1);

  if (duplicateSku) {
    throw new ConflictError("A variant with this SKU already exists.");
  }

  const selectedValues = await validateVariantAttributes(
    product.id,
    product.categoryId,
    payload.attributeValueIds,
  );

  const generatedTitle =
    payload.title ??
    (selectedValues.length > 0
      ? selectedValues.map((v) => v.value).join(" / ").slice(0, 255)
      : null);

  // First variant of a product becomes default automatically (provided it's active)
  const shouldBeDefault =
    existingVariants.length === 0 ? payload.isActive : payload.isDefault;

  try {
    const createdVariant = await db.transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx
          .update(variants)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(
            and(eq(variants.productId, product.id), eq(variants.isDefault, true)),
          );
      }

      const [inserted] = await tx
        .insert(variants)
        .values({
          productId: product.id,
          sku: payload.sku,
          barcode: payload.barcode ?? null,
          title: generatedTitle,
          price: formatMoney(payload.price),
          originalPrice:
            payload.originalPrice !== undefined && payload.originalPrice !== null
              ? formatMoney(payload.originalPrice)
              : null,
          costPrice: formatMoney(payload.costPrice),
          stockQuantity: payload.stockQuantity,
          lowStockThreshold: payload.lowStockThreshold,
          weightGrams: payload.weightGrams,
          isDefault: shouldBeDefault,
          isActive: payload.isActive,
          displayOrder: payload.displayOrder,
        })
        .returning();

      if (payload.attributeValueIds.length > 0 && inserted) {
        await tx.insert(variantAttributeValues).values(
          payload.attributeValueIds.map((attributeValueId) => ({
            variantId: inserted.id,
            attributeValueId,
          })),
        );
      }

      return inserted!;
    });

    const [enriched] = await attachAttributesToVariants([createdVariant]);
    return enriched;
  } catch (error) {
    if (getPgConstraintCode(error) === "23505") {
      throw new ConflictError("A variant with this SKU already exists.");
    }
    throw error;
  }
};

const getProductVariants = async (
  productId: string,
  query: TGetProductVariantsQuery,
) => {
  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) {
    throw new NotFoundError("Product not found.");
  }

  const whereClause =
    query.isActive !== undefined
      ? and(
          eq(variants.productId, productId),
          eq(variants.isActive, query.isActive),
        )
      : eq(variants.productId, productId);

  const variantRows = await db
    .select()
    .from(variants)
    .where(whereClause)
    .orderBy(
      desc(variants.isDefault),
      asc(variants.displayOrder),
      asc(variants.createdAt),
    );

  return attachAttributesToVariants(variantRows);
};

const updateVariantById = async (
  productId: string,
  variantId: string,
  payload: TUpdateVariantPayload,
) => {
  const [[product], [existing]] = await Promise.all([
    db.select().from(products).where(eq(products.id, productId)).limit(1),
    db
      .select()
      .from(variants)
      .where(and(eq(variants.id, variantId), eq(variants.productId, productId)))
      .limit(1),
  ]);

  if (!product) {
    throw new NotFoundError("Product not found.");
  }

  if (!existing) {
    throw new NotFoundError("Variant not found for this product.");
  }

  if (payload.sku !== undefined && payload.sku !== existing.sku) {
    const [duplicateSku] = await db
      .select({ id: variants.id })
      .from(variants)
      .where(and(eq(variants.sku, payload.sku), ne(variants.id, existing.id)))
      .limit(1);

    if (duplicateSku) {
      throw new ConflictError("A variant with this SKU already exists.");
    }
  }

  const nextPrice =
    payload.price !== undefined ? payload.price : Number(existing.price);
  const nextOriginalPrice =
    payload.originalPrice !== undefined
      ? payload.originalPrice
      : existing.originalPrice !== null
        ? Number(existing.originalPrice)
        : null;

  if (nextOriginalPrice !== null && nextOriginalPrice < nextPrice) {
    throw new BadRequest("Original price cannot be less than selling price.");
  }

  const nextIsActive =
    payload.isActive !== undefined ? payload.isActive : existing.isActive;
  const nextIsDefault =
    payload.isDefault !== undefined ? payload.isDefault : existing.isDefault;

  if (!nextIsActive && nextIsDefault) {
    throw new BadRequest(
      "Cannot deactivate a default variant. Assign another variant as default first.",
    );
  }

  if (payload.isActive === false && product.status === "active") {
    const [otherActive] = await db
      .select({ id: variants.id })
      .from(variants)
      .where(
        and(
          eq(variants.productId, product.id),
          eq(variants.isActive, true),
          ne(variants.id, existing.id),
        ),
      )
      .limit(1);

    if (!otherActive) {
      throw new BadRequest(
        "Cannot deactivate the only active variant of an active product.",
      );
    }
  }

  if (payload.attributeValueIds !== undefined) {
    if (product.hasVariants && payload.attributeValueIds.length === 0) {
      throw new BadRequest(
        "At least one attribute value is required when hasVariants is enabled.",
      );
    }

    await validateVariantAttributes(
      product.id,
      product.categoryId,
      payload.attributeValueIds,
      existing.id,
    );
  }

  try {
    const updatedVariant = await db.transaction(async (tx) => {
      if (payload.isDefault === true && !existing.isDefault) {
        await tx
          .update(variants)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(
            and(
              eq(variants.productId, product.id),
              eq(variants.isDefault, true),
              ne(variants.id, existing.id),
            ),
          );
      }

      const {
        price,
        originalPrice,
        costPrice,
        attributeValueIds,
        ...restPayload
      } = payload;
      const updateSet: Partial<typeof variants.$inferInsert> = {
        ...removeUndefined(restPayload),
        updatedAt: new Date(),
      };

      if (price !== undefined) updateSet.price = formatMoney(price);
      if (originalPrice !== undefined) {
        updateSet.originalPrice =
          originalPrice !== null ? formatMoney(originalPrice) : null;
      }
      if (costPrice !== undefined) updateSet.costPrice = formatMoney(costPrice);

      const [updated] = await tx
        .update(variants)
        .set(updateSet)
        .where(eq(variants.id, existing.id))
        .returning();

      if (attributeValueIds !== undefined) {
        await tx
          .delete(variantAttributeValues)
          .where(eq(variantAttributeValues.variantId, existing.id));

        if (attributeValueIds.length > 0) {
          await tx.insert(variantAttributeValues).values(
            attributeValueIds.map((attributeValueId) => ({
              variantId: existing.id,
              attributeValueId,
            })),
          );
        }
      }

      return updated!;
    });

    const [enriched] = await attachAttributesToVariants([updatedVariant]);
    return enriched;
  } catch (error) {
    if (getPgConstraintCode(error) === "23505") {
      throw new ConflictError("A variant with this SKU already exists.");
    }
    throw error;
  }
};

const setDefaultVariant = async (productId: string, variantId: string) => {
  const [variant] = await db
    .select()
    .from(variants)
    .where(and(eq(variants.id, variantId), eq(variants.productId, productId)))
    .limit(1);

  if (!variant) {
    throw new NotFoundError("Variant not found for this product.");
  }

  if (!variant.isActive) {
    throw new BadRequest("An inactive variant cannot be set as default.");
  }

  if (variant.isDefault) {
    throw new BadRequest("This variant is already set as default.");
  }

  const updated = await db.transaction(async (tx) => {
    await tx
      .update(variants)
      .set({ isDefault: false, updatedAt: new Date() })
      .where(
        and(eq(variants.productId, productId), eq(variants.isDefault, true)),
      );

    const [nextDefault] = await tx
      .update(variants)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(eq(variants.id, variant.id))
      .returning();

    return nextDefault!;
  });

  const [enriched] = await attachAttributesToVariants([updated]);
  return enriched;
};

const deleteVariantById = async (productId: string, variantId: string) => {
  return db.transaction(async (tx) => {
    const [[product], [existing]] = await Promise.all([
      tx.select().from(products).where(eq(products.id, productId)).limit(1),
      tx
        .select()
        .from(variants)
        .where(and(eq(variants.id, variantId), eq(variants.productId, productId)))
        .limit(1),
    ]);

    if (!product) {
      throw new NotFoundError("Product not found.");
    }

    if (!existing) {
      throw new NotFoundError("Variant not found for this product.");
    }

    const [usedInOrder] = await tx
      .select({ id: orderItems.id })
      .from(orderItems)
      .where(eq(orderItems.variantId, existing.id))
      .limit(1);

    if (usedInOrder) {
      throw new BadRequest(
        "Cannot delete variant because it has existing order history. Deactivate it instead.",
      );
    }

    const remainingVariants = await tx
      .select()
      .from(variants)
      .where(and(eq(variants.productId, productId), ne(variants.id, existing.id)))
      .orderBy(asc(variants.displayOrder), asc(variants.createdAt));

    if (
      product.status === "active" &&
      !remainingVariants.some((v) => v.isActive)
    ) {
      throw new BadRequest(
        "Cannot delete the last active variant of an active product.",
      );
    }

    const [deleted] = await tx
      .delete(variants)
      .where(eq(variants.id, existing.id))
      .returning();

    // Promote another active variant as default if the deleted one was default
    if (existing.isDefault) {
      const nextDefaultCandidate = remainingVariants.find((v) => v.isActive);
      if (nextDefaultCandidate) {
        await tx
          .update(variants)
          .set({ isDefault: true, updatedAt: new Date() })
          .where(eq(variants.id, nextDefaultCandidate.id));
      }
    }

    return deleted ?? existing;
  });
};

// ==========================================
// Product Image Services
// ==========================================

const uploadProductImages = async (
  productId: string,
  payload: TUploadProductImagesPayload,
  files: TMulterFile[],
) => {
  if (!files || files.length === 0) {
    throw new BadRequest("At least one image file is required.");
  }

  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) {
    throw new NotFoundError("Product not found.");
  }

  if (payload.variantId) {
    const [variant] = await db
      .select({ id: variants.id })
      .from(variants)
      .where(
        and(
          eq(variants.id, payload.variantId),
          eq(variants.productId, product.id),
        ),
      )
      .limit(1);

    if (!variant) {
      throw new NotFoundError("Variant not found for this product.");
    }
  }

  const uploadedUrls: string[] = [];

  try {
    const uploadResults = await Promise.all(
      files.map((file) =>
        uploadFileIntoCloudinary(file, File_FOLDER_NAME.PRODUCT_IMAGES),
      ),
    );

    const validUploads = uploadResults.filter(
      (res): res is NonNullable<typeof res> =>
        Boolean(res?.secure_url && res?.public_id),
    );

    if (validUploads.length === 0) {
      throw new BadRequest("Failed to upload product images.");
    }

    for (const item of validUploads) {
      uploadedUrls.push(item.secure_url);
    }

    const insertedImages = await db.transaction(async (tx) => {
      const [existingPrimary] = await tx
        .select({ id: productImages.id })
        .from(productImages)
        .where(
          and(
            eq(productImages.productId, product.id),
            eq(productImages.isPrimary, true),
          ),
        )
        .limit(1);

      const shouldSetPrimaryOnFirst = payload.isPrimary || !existingPrimary;

      if (payload.isPrimary && existingPrimary) {
        await tx
          .update(productImages)
          .set({ isPrimary: false, updatedAt: new Date() })
          .where(eq(productImages.id, existingPrimary.id));
      }

      return tx
        .insert(productImages)
        .values(
          validUploads.map((uploaded, idx) => ({
            productId: product.id,
            variantId: payload.variantId ?? null,
            imageUrl: uploaded.secure_url,
            publicId: uploaded.public_id,
            altText: payload.altText ?? null,
            isPrimary: shouldSetPrimaryOnFirst && idx === 0,
            displayOrder: payload.displayOrder + idx,
          })),
        )
        .returning();
    });

    return insertedImages;
  } catch (error) {
    if (uploadedUrls.length > 0) {
      deleteFilesByUrls(uploadedUrls).catch((err) => {
        console.error("Failed to rollback product gallery uploads:", err);
      });
    }
    throw error;
  }
};

const updateProductImageById = async (
  productId: string,
  imageId: string,
  payload: TUpdateProductImagePayload,
) => {
  const [existing] = await db
    .select()
    .from(productImages)
    .where(
      and(
        eq(productImages.id, imageId),
        eq(productImages.productId, productId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Product image not found for this product.");
  }

  if (payload.variantId) {
    const [variant] = await db
      .select({ id: variants.id })
      .from(variants)
      .where(
        and(
          eq(variants.id, payload.variantId),
          eq(variants.productId, productId),
        ),
      )
      .limit(1);

    if (!variant) {
      throw new NotFoundError("Variant not found for this product.");
    }
  }

  return db.transaction(async (tx) => {
    if (payload.isPrimary === true && !existing.isPrimary) {
      await tx
        .update(productImages)
        .set({ isPrimary: false, updatedAt: new Date() })
        .where(
          and(
            eq(productImages.productId, productId),
            eq(productImages.isPrimary, true),
            ne(productImages.id, existing.id),
          ),
        );
    }

    const [updated] = await tx
      .update(productImages)
      .set({
        ...removeUndefined(payload),
        updatedAt: new Date(),
      })
      .where(eq(productImages.id, existing.id))
      .returning();

    return updated;
  });
};

const deleteProductImageById = async (productId: string, imageId: string) => {
  const deleted = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(productImages)
      .where(
        and(
          eq(productImages.id, imageId),
          eq(productImages.productId, productId),
        ),
      )
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Product image not found for this product.");
    }

    const [deletedImage] = await tx
      .delete(productImages)
      .where(eq(productImages.id, existing.id))
      .returning();

    if (existing.isPrimary) {
      const [nextPrimary] = await tx
        .select({ id: productImages.id })
        .from(productImages)
        .where(eq(productImages.productId, productId))
        .orderBy(asc(productImages.displayOrder), asc(productImages.createdAt))
        .limit(1);

      if (nextPrimary) {
        await tx
          .update(productImages)
          .set({ isPrimary: true, updatedAt: new Date() })
          .where(eq(productImages.id, nextPrimary.id));
      }
    }

    return deletedImage ?? existing;
  });

  if (isCloudinaryUploadUrl(deleted.imageUrl)) {
    deleteFilesByUrls([deleted.imageUrl]).catch((err) => {
      console.error("Failed to delete product image from Cloudinary:", err);
    });
  }

  return deleted;
};

const getProductStats = async () => {
  const [productSummary, variantSummary] = await Promise.all([
    db
      .select({
        totalProducts: sql<number>`count(*)::int`,
        activeProducts: sql<number>`count(*) filter (where ${products.status} = 'active')::int`,
        draftProducts: sql<number>`count(*) filter (where ${products.status} = 'draft')::int`,
        archivedProducts: sql<number>`count(*) filter (where ${products.status} = 'archived')::int`,
        featuredProducts: sql<number>`count(*) filter (where ${products.isFeatured} = true)::int`,
        totalUnitsSold: sql<number>`coalesce(sum(${products.totalSold}), 0)::int`,
      })
      .from(products),
    db
      .select({
        totalVariants: sql<number>`count(*)::int`,
        activeVariants: sql<number>`count(*) filter (where ${variants.isActive} = true)::int`,
        outOfStockVariants: sql<number>`count(*) filter (where ${variants.stockQuantity} = 0)::int`,
        lowStockVariants: sql<number>`count(*) filter (where ${variants.stockQuantity} > 0 and ${variants.stockQuantity} <= ${variants.lowStockThreshold})::int`,
      })
      .from(variants),
  ]);

  return {
    ...productSummary[0]!,
    ...variantSummary[0]!,
  };
};

export const productServices = {
  createProduct,
  updateProductById,
  getProductById,
  getProductBySlug,
  getAllProducts,
  getAllActiveProducts,
  updateProductStatusById,
  toggleProductFeatured,
  deleteProductById,
  createVariant,
  getProductVariants,
  updateVariantById,
  setDefaultVariant,
  deleteVariantById,
  uploadProductImages,
  updateProductImageById,
  deleteProductImageById,
  getProductStats,
};
