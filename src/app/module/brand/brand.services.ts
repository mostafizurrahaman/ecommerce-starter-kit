import { count, eq, sql } from "drizzle-orm";
import { File_FOLDER_NAME } from "../../constants/folder_name";
import { db } from "../../db";
import { brands, type TBrandStatusType } from "../../db/schemas";
import { BadRequest, ConflictError, NotFoundError } from "../../errors";
import type { IBrandFiles } from "../../interfaces/file.types";
import { generateSlug } from "../../utils";
import { deleteFilesByUrls } from "../../utils/cloudinary/delete-files";
import uploadFileIntoCloudinary from "../../utils/cloudinary/upload-file";
import { DrizzleQueryBuilder } from "../../utils/drizzle-builder";
import { removeUndefined } from "../../utils/remove-undefined";
import type {
  TCreateBrandPayloadType,
  TGetAllActiveBrandQueryType,
  TGetAllBrandQueryType,
  TUpdateBrandPayloadType,
} from "./brand.validation";

const createBrand = async (
  payload: TCreateBrandPayloadType,
  files: IBrandFiles,
) => {
  const {
    name,
    description,
    displayOrder,
    metaTitle,
    metaDescription,
    imageAltText,
  } = payload;

  // Slug:
  const slug = generateSlug(name);

  // Check duplicate slug:
  const duplicate = await db.query.brands.findFirst({
    where: {
      slug,
    },
  });

  if (duplicate) {
    throw new ConflictError("You have already a brand with this name.");
  }

  let newUrls = [];
  let brandImageUrl: string | null = null;
  let ogImageUrl: string | null = null;
  const brandImageFile = files?.brandImage?.[0];
  const ogImageFile = files?.ogImage?.[0];

  try {
    // category file:
    if (brandImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        brandImageFile,
        File_FOLDER_NAME.BRAND_IMAGES,
      );

      if (uploadedImage) {
        newUrls.push(uploadedImage.secure_url);
        brandImageUrl = uploadedImage.secure_url;
      }
    }

    // og image file:
    if (ogImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        ogImageFile,
        File_FOLDER_NAME.BRAND_IMAGES,
      );

      if (uploadedImage) {
        newUrls.push(uploadedImage.secure_url);
        ogImageUrl = uploadedImage.secure_url;
      }
    }

    // Create the brand:
    const [brand] = await db
      .insert(brands)
      .values({
        name,
        slug,
        description,
        imageUrl: brandImageUrl,
        imageAltText: brandImageUrl ? imageAltText : null,
        displayOrder,
        isFeatured: false,
        status: "active",
        metaTitle,
        metaDescription,
        ogImageUrl,
      })
      .returning();

    return brand;
  } catch (error) {
    if (newUrls?.length > 0) {
      deleteFilesByUrls(newUrls).catch((err) => {
        console.log("Failed to delete uploaded brand files", err);
      });
    }

    throw error;
  }
};

const updateBrand = async (
  id: string,
  payload: TUpdateBrandPayloadType,
  files: IBrandFiles,
) => {
  const { name } = payload;

  const existingBrand = await db.query.brands.findFirst({
    where: {
      id,
    },
  });

  if (!existingBrand) {
    throw new NotFoundError("Brand not found.");
  }

  let newSlug = existingBrand.slug;
  if (name !== undefined && name !== existingBrand.name) {
    newSlug = generateSlug(name);
  }

  // Check duplicate slug:
  const duplicate = await db.query.brands.findFirst({
    where: {
      slug: newSlug,
      id: { ne: existingBrand.id },
    },
  });

  if (duplicate) {
    throw new ConflictError("You have already a brand with this name.");
  }

  const newUrls: string[] = [];
  const oldUrls: string[] = [];

  let brandImageUrl: string | null = existingBrand.imageUrl || null;
  let ogImageUrl: string | null = existingBrand.ogImageUrl || null;
  const brandImageFile = files?.brandImage?.[0];
  const ogImageFile = files?.ogImage?.[0];

  try {
    // category file:
    if (brandImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        brandImageFile,
        File_FOLDER_NAME.BRAND_IMAGES,
      );

      if (uploadedImage) {
        if (brandImageUrl) oldUrls.push(brandImageUrl);
        newUrls.push(uploadedImage.secure_url);
        brandImageUrl = uploadedImage.secure_url;
      }
    }

    // og image file:
    if (ogImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        ogImageFile,
        File_FOLDER_NAME.BRAND_IMAGES,
      );

      if (uploadedImage) {
        if (ogImageUrl) oldUrls.push(ogImageUrl);
        newUrls.push(uploadedImage.secure_url);
        ogImageUrl = uploadedImage.secure_url;
      }
    }

    const updatedFields = removeUndefined(payload);

    // Create the brand:
    const [brand] = await db
      .update(brands)
      .set({
        ...updatedFields,
        slug: newSlug,
        imageUrl: brandImageUrl,
        ogImageUrl,
      })
      .where(eq(brands.id, existingBrand.id))
      .returning();

    if (oldUrls?.length > 0) {
      deleteFilesByUrls(oldUrls).catch((err) => {
        console.log("Failed to delete old images", err);
      });
    }

    return brand;
  } catch (error) {
    if (newUrls?.length > 0) {
      deleteFilesByUrls(newUrls).catch((err) => {
        console.log("Failed to delete uploaded brand files", err);
      });
    }
    // console.log("Error", error?.cause);
    throw error;
  }
};

const getBrandById = async (id: string) => {
  const result = await db.query.brands.findFirst({
    where: {
      id,
    },
  });

  if (!result) {
    throw new NotFoundError("Brand not found.");
  }

  return result;
};

const getBrandBySlug = async (slug: string) => {
  const result = await db.query.brands.findFirst({
    where: {
      slug,
    },
  });

  if (!result) {
    throw new NotFoundError("Brand not found.");
  }

  return result;
};

const getAllBrands = async (query: TGetAllBrandQueryType) => {
  console.log(query);

  const qb = new DrizzleQueryBuilder(brands, query)
    .search([brands.name, brands.description])
    .filter({
      brandId: brands.id,
      isFeatured: brands.isFeatured,
      status: brands.status,
    })
    .sort({
      displayOrder: brands.displayOrder,
      status: brands.status,
      createdAt: brands.createdAt,
      updatedAt: brands.updatedAt,
      isFeatured: brands.isFeatured,
    })
    .paginate(10, 100);

  const { limit, offset, orderBy, where } = qb.build();

  const [result, metaInfo] = await Promise.all([
    db
      .select({
        id: brands.id,
        name: brands.name,
        imageUrl: brands.imageUrl,
        slug: brands.slug,
        isFeatured: brands.isFeatured,
        displayOrder: brands.displayOrder,
        status: brands.status,
        createdAt: brands.createdAt,
        updatedAt: brands.updatedAt,
      })
      .from(brands)
      .where(where)
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db
      .select({
        total: count(),
      })
      .from(brands)
      .where(where),
  ]);

  const meta = qb.getMeta(metaInfo?.[0]?.total as number);

  return {
    data: result,
    meta,
  };
};

const getAllActiveBrands = async (query: TGetAllActiveBrandQueryType) => {
  return await getAllBrands({
    ...query,
    status: "active",
  });
};

const updateBrandStatusById = async (id: string, status: TBrandStatusType) => {
  const brand = await db.query.brands.findFirst({
    where: {
      id,
    },
  });

  if (!brand) {
    throw new NotFoundError("Brand not found.");
  }

  // 1. Status movement.
  const nextStatus = status;
  const currentStatus = brand.status;
  const updatedData: Partial<typeof brands.$inferInsert> = {
    status: nextStatus,
  };

  if (currentStatus === nextStatus) {
    throw new BadRequest(`Brand has already been marked as ${brand.status}.`);
  }

  // Only an active brand can be featured:
  if (nextStatus !== "active") {
    updatedData.isFeatured = false;
  }

  const [newBrand] = await db
    .update(brands)
    .set(updatedData)
    .where(eq(brands.id, brand.id))
    .returning();

  return newBrand;
};

const toggleFeatured = async (id: string) => {
  const brand = await db.query.brands.findFirst({
    where: {
      id,
    },
  });

  if (!brand) {
    throw new NotFoundError("Brand not found.");
  }

  const isFeatured = !brand.isFeatured;

  if (isFeatured && brand.status === "inactive") {
    throw new BadRequest("Only active brand can be featured.");
  }

  const [newBrand] = await db
    .update(brands)
    .set({
      isFeatured,
    })
    .where(eq(brands.id, brand.id))
    .returning();

  return newBrand;
};

const deleteBrand = async (id: string) => {
  const brand = await db.query.brands.findFirst({
    where: {
      id,
    },
  });

  if (!brand) {
    throw new NotFoundError("Brand not found.");
  }

  if (brand.status === "active") {
    throw new BadRequest("Only inactive brands can be deleted.");
  }

  const oldUrls = [brand.imageUrl, brand.ogImageUrl].filter(
    (url): url is string => Boolean(url),
  );

  const [deletedBrand] = await db
    .delete(brands)
    .where(eq(brands.id, id))
    .returning();

  // Delete Cloudinary images
  if (oldUrls.length > 0) {
    deleteFilesByUrls(oldUrls).catch((error) => {
      console.error("Failed to delete brand images:", error);
    });
  }

  return deletedBrand;
};

const getBrandStats = async () => {
  const [summary] = await db
    .select({
      totalBrands: sql<number>`count(*)::int`,
      activeBrands: sql<number>`count(*) filter (where ${brands.status} = 'active')::int`,
      inactiveBrands: sql<number>`count(*) filter (where ${brands.status} = 'inactive')::int`,
      featuredBrands: sql<number>`count(*) filter (where ${brands.isFeatured} = true)::int`,
    })
    .from(brands);

  return summary!;
};

export const brandServices = {
  createBrand,
  updateBrand,
  getBrandBySlug,
  getBrandById,
  getAllBrands,
  getAllActiveBrands,
  updateBrandStatusById,
  toggleFeatured,
  deleteBrand,
  getBrandStats,
};
