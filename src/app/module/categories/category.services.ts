import {
  categories,
  type TCategoryInsertPayloadType,
  type TGetUser,
  type TInsertUser,
} from "@/app/db/schemas";
import type { TCreateCategoryPayload } from "./category.validations";
import type { ICategoryFiles } from "@/app/interfaces/file.types";
import { db } from "@/app/db";
import { BadRequest, ConflictError } from "@/app/errors";
import { getArticle } from "@/app/utils/get-article";
import { generateSlug } from "@/app/utils";

import uploadFileIntoCloudinary from "@/app/utils/cloudinary/upload-file";
import { File_FOLDER_NAME } from "@/app/constants/folder_name";
import { deleteFilesByUrls } from "@/app/utils/cloudinary/delete-files";

const createCategory = async (
  payload: TCreateCategoryPayload,
  files: ICategoryFiles,
) => {
  const {
    parentId,
    title,
    description,
    displayOrder,
    imageAltText,
    metaTitle,
    metaDescription,
  } = payload;

  // 1. Check is parent category exists ?:
  let parentCategory = null;
  if (parentId) {
    parentCategory = await db.query.categories.findFirst({
      where: {
        id: parentId,
      },
    });

    if (!parentCategory) {
      throw new BadRequest("Parent category not found.");
    }

    if (parentCategory.status !== "active") {
      throw new BadRequest(
        `You can not add another category as child under ${getArticle(parentCategory.status)} ${parentCategory.status} category.`,
      );
    }
  }

  // 2. Generate slug and check duplicate:
  let slug = generateSlug(title);
  if (parentCategory) {
    slug = generateSlug(`${parentCategory?.slug}-${title}`);
  }

  const duplicateSlug = await db.query.categories.findFirst({
    where: {
      slug,
    },
  });

  if (duplicateSlug) {
    throw new ConflictError("A category with this slug already exists.");
  }

  let depth = 1;
  if (parentCategory) depth = (parentCategory.depth || 0) + 1;

  if (depth > 3) {
    throw new BadRequest("Category nesting cannot exceed 3 levels.");
  }

  let newUrls = [];
  let categoryImageUrl: string | null = null;
  let ogImageUrl: string | null = null;
  const categoryImageFile = files?.categoryImage?.[0];
  const ogImageFile = files?.ogImage?.[0];

  try {
    // category file:
    if (categoryImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        categoryImageFile,
        File_FOLDER_NAME.CATEGORY_IMAGES,
      );

      if (uploadedImage) {
        newUrls.push(uploadedImage.secure_url);
        categoryImageUrl = uploadedImage.secure_url;
      }
    }

    // og image file:
    if (ogImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        ogImageFile,
        File_FOLDER_NAME.CATEGORY_IMAGES,
      );

      if (uploadedImage) {
        newUrls.push(uploadedImage.secure_url);
        ogImageUrl = uploadedImage.secure_url;
      }
    }

    const categoryPayload: TCategoryInsertPayloadType = {
      parentId: parentCategory?.id ?? null,
      title,
      slug,
      description,
      imageUrl: categoryImageUrl,
      imageAltText,
      depth,
      displayOrder,
      metaTitle,
      metaDescription,
      ogImageUrl: ogImageUrl,
      status: "active",
    };

    const [newCategory] = await db
      .insert(categories)
      .values(categoryPayload)
      .returning();

    return newCategory;
  } catch (error) {
    if (newUrls.length > 0) {
      await deleteFilesByUrls(newUrls).catch((err) => {
        console.error("Failed to cleanup uploaded images:", err);
      });
    }

    throw error;
  }
};
const updateCategoryByID = async (
  categoryId: string,
  payload: TCreateCategoryPayload,
  files: ICategoryFiles,
) => {
  const {
    parentId,
    title,
    description,
    displayOrder,
    imageAltText,
    metaTitle,
    metaDescription,
  } = payload;

  // 1. Check is parent category exists ?:
  let parentCategory = null;
  if (parentId) {
    parentCategory = await db.query.categories.findFirst({
      where: {
        id: parentId,
      },
    });

    if (!parentCategory) {
      throw new BadRequest("Parent category not found.");
    }

    if (parentCategory.status !== "active") {
      throw new BadRequest(
        `You can not add another category as child under ${getArticle(parentCategory.status)} ${parentCategory.status} category.`,
      );
    }
  }

  // 2. Generate slug and check duplicate:
  let slug = generateSlug(title);
  if (parentCategory) {
    slug = generateSlug(`${parentCategory?.slug}-${title}`);
  }

  const duplicateSlug = await db.query.categories.findFirst({
    where: {
      slug,
    },
  });

  if (duplicateSlug) {
    throw new ConflictError("A category with this slug already exists.");
  }

  let depth = 1;
  if (parentCategory) depth = (parentCategory.depth || 0) + 1;

  if (depth > 3) {
    throw new BadRequest("Category nesting cannot exceed 3 levels.");
  }

  let newUrls = [];
  let categoryImageUrl: string | null = null;
  let ogImageUrl: string | null = null;
  const categoryImageFile = files?.categoryImage?.[0];
  const ogImageFile = files?.ogImage?.[0];

  try {
    // category file:
    if (categoryImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        categoryImageFile,
        File_FOLDER_NAME.CATEGORY_IMAGES,
      );

      if (uploadedImage) {
        newUrls.push(uploadedImage.secure_url);
        categoryImageUrl = uploadedImage.secure_url;
      }
    }

    // og image file:
    if (ogImageFile) {
      const uploadedImage = await uploadFileIntoCloudinary(
        ogImageFile,
        File_FOLDER_NAME.CATEGORY_IMAGES,
      );

      if (uploadedImage) {
        newUrls.push(uploadedImage.secure_url);
        ogImageUrl = uploadedImage.secure_url;
      }
    }

    const categoryPayload: TCategoryInsertPayloadType = {
      parentId: parentCategory?.id ?? null,
      title,
      slug,
      description,
      imageUrl: categoryImageUrl,
      imageAltText,
      depth,
      displayOrder,
      metaTitle,
      metaDescription,
      ogImageUrl: ogImageUrl,
      status: "active",
    };

    const [newCategory] = await db
      .insert(categories)
      .values(categoryPayload)
      .returning();

    return newCategory;
  } catch (error) {
    if (newUrls.length > 0) {
      await deleteFilesByUrls(newUrls).catch((err) => {
        console.error("Failed to cleanup uploaded images:", err);
      });
    }

    throw error;
  }
};

export const CategoryServices = {
  createCategory,
};
