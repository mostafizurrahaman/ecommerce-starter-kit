import {
  categories,
  type TCategoryGetPayloadType,
  type TCategoryInsertPayloadType,
} from "@/app/db/schemas";
import type {
  TCreateCategoryPayload,
  TGetAllActiveCategoryQueryType,
  TGetAllCategoryQueryType,
  TUpdateCategoryPayload,
  TUpdateCategoryStatusPayload,
} from "./category.validations";
import type { ICategoryFiles } from "@/app/interfaces/file.types";
import { db } from "@/app/db";
import { BadRequest, NotFoundError } from "@/app/errors";
import { getArticle } from "@/app/utils/get-article";

import uploadFileIntoCloudinary from "@/app/utils/cloudinary/upload-file";
import { File_FOLDER_NAME } from "@/app/constants/folder_name";
import { deleteFilesByUrls } from "@/app/utils/cloudinary/delete-files";
import {
  checkIsDuplicateCategorySlug,
  getCategoryDescendants,
} from "./category.utils";
import { removeUndefined } from "@/app/utils/remove-undefined";
import { and, asc, count, desc, eq, ilike, or, sql, SQL } from "drizzle-orm";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import { alias } from "drizzle-orm/pg-core";

// Create category:
const createCategory = async (
  payload: TCreateCategoryPayload,
  files: ICategoryFiles,
) => {
  const {
    parentId,
    title,
    slug,
    description,
    displayOrder,
    imageAltText,
    metaTitle,
    isFeatured,
    isShowNav,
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

  await checkIsDuplicateCategorySlug(slug);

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
      isFeatured,
      isShowNav,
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

// Update category by ID:
const updateCategoryByID = async (
  categoryId: string,
  payload: TUpdateCategoryPayload,
  files: ICategoryFiles,
) => {
  const { parentId, slug, ...restPayload } = payload;

  // Is Current Category Changed ?:
  const existingCategory = await db.query.categories.findFirst({
    where: {
      id: categoryId,
    },
  });

  if (!existingCategory) {
    throw new NotFoundError("Category not found.");
  }

  if (existingCategory.status === "archived") {
    throw new BadRequest("You can not updated an archived category.");
  }

  // Check the slug unique:
  let newSlug = existingCategory.slug;
  if (slug !== undefined) {
    await checkIsDuplicateCategorySlug(slug, existingCategory.id);
    newSlug = slug;
  }

  // Check is
  const isParentChanged =
    parentId !== undefined && parentId !== existingCategory.parentId;
  const nextParentId =
    parentId !== undefined ? parentId : existingCategory.parentId;

  let parentCategory: TCategoryGetPayloadType | null = null;

  if (nextParentId) {
    // check is same category:
    if (nextParentId === existingCategory.id) {
      throw new BadRequest("A category can not be it's parent.");
    }

    parentCategory = (await db.query.categories.findFirst({
      where: {
        id: nextParentId,
      },
    })) as TCategoryGetPayloadType;

    if (isParentChanged) {
      if (!parentCategory) {
        throw new NotFoundError("Parent category not found.");
      }

      if (parentCategory.status !== "active") {
        throw new BadRequest(
          `You cannot move a category under ${getArticle(parentCategory.status)} ${parentCategory.status} category.`,
        );
      }
    }
  }

  // New Depth define:
  const newDepth = parentCategory ? parentCategory?.depth + 1 : 1;
  const isDepthChange = newDepth !== existingCategory.depth;
  if (newDepth > 3) {
    throw new BadRequest(
      "Category nesting cannot exceed 3 levels including its subcategories.",
    );
  }

  // Descendants :
  const descendants = await getCategoryDescendants(categoryId);

  if (isParentChanged && nextParentId) {
    const isMovingUnderDescendant = descendants.some(
      (desc) => desc.id === nextParentId,
    );

    if (isMovingUnderDescendant) {
      throw new BadRequest("Cannot move a category under its own subcategory.");
    }
  }

  // Child er depth:
  const maxDescendantOffset =
    descendants?.length > 0
      ? Math.max(...descendants.map((desc) => desc.relativeLevel))
      : 0;

  if (maxDescendantOffset + newDepth > 3) {
    if (newDepth + maxDescendantOffset > 3) {
      throw new BadRequest(
        "Category nesting cannot exceed 3 levels including its subcategories.",
      );
    }
  }

  // Filter given field:
  const updatedPayload = removeUndefined(restPayload);
  console.log("updatedPayload", updatedPayload);

  // newFiles:
  const newUrls: string[] = [];
  const oldUrls: string[] = [];
  let imageUrl = existingCategory?.imageUrl || null;
  let ogImageUrl = existingCategory?.ogImageUrl || null;
  // Files:
  const categoryImageFile = files?.categoryImage?.[0] || null;
  const ogImageFile = files?.ogImage?.[0] || null;

  console.log({
    isParentChanged,
    newDepth,
    descendants,
  });

  try {
    if (categoryImageFile) {
      const uploadedFile = await uploadFileIntoCloudinary(
        categoryImageFile,
        File_FOLDER_NAME.CATEGORY_IMAGES,
      );

      if (uploadedFile?.secure_url) {
        if (existingCategory.imageUrl) oldUrls.push(existingCategory.imageUrl);
        newUrls.push(uploadedFile.secure_url);
        imageUrl = uploadedFile.secure_url;
      }
    }

    if (ogImageFile) {
      const uploadedFile = await uploadFileIntoCloudinary(
        ogImageFile,
        File_FOLDER_NAME.CATEGORY_IMAGES,
      );

      if (uploadedFile?.secure_url) {
        if (existingCategory.ogImageUrl)
          oldUrls.push(existingCategory.ogImageUrl);
        newUrls.push(uploadedFile.secure_url);
        ogImageUrl = uploadedFile.secure_url;
      }
    }

    // Do the final operation:
    const result = await db.transaction(async (tx) => {
      // Update category:
      const [updatedCategory] = await tx
        .update(categories)
        .set({
          ...updatedPayload,
          parentId: nextParentId,
          slug: newSlug,
          depth: newDepth,
          imageUrl: imageUrl,
          ogImageUrl: ogImageUrl,
          updatedAt: new Date(),
        })
        .where(eq(categories.id, existingCategory.id))
        .returning();

      // Update Descendent Categories depth If parent depth changed:

      if (
        isDepthChange &&
        Array.isArray(descendants) &&
        descendants.length > 0
      ) {
        for (const child of descendants) {
          await tx
            .update(categories)
            .set({
              depth: newDepth + child.relativeLevel,
              updatedAt: new Date(),
            })
            .where(eq(categories.id, child.id));
        }
      }

      return updatedCategory;
    });

    if (oldUrls.length > 0) {
      deleteFilesByUrls(oldUrls).catch((err) => {
        console.error("Failed to cleanup old images:", err);
      });
    }

    return result;
  } catch (error) {
    if (newUrls.length > 0) {
      deleteFilesByUrls(newUrls).catch((err) => {
        console.error("Failed to cleanup uploaded images:", err);
      });
    }

    throw error;
  }
};

// Get Category By ID:
const getCategoryByID = async (id: string) => {
  const category = await db.query.categories.findFirst({
    where: {
      id,
    },
    columns: {
      id: true,
      title: true,
      description: true,
      slug: true,
      status: true,
      depth: true,
      parentId: true,
      displayOrder: true,
      imageAltText: true,
      imageUrl: true,
      metaTitle: true,
      metaDescription: true,
      ogImageUrl: true,
      createdAt: true,
      updatedAt: true,
    },
    with: {
      parent: {
        columns: {
          id: true,
          title: true,
          description: true,
          slug: true,
          status: true,
          depth: true,
        },
      },
      children: {
        columns: {
          id: true,
          title: true,
          description: true,
          slug: true,
          status: true,
          depth: true,
          displayOrder: true,
        },
        where: {
          status: "active",
        },
      },
    },
  });

  if (!category) {
    throw new NotFoundError("Category not found.");
  }

  return category;
};

// Get Category By ID:
const getCategoryBySlug = async (slug: string) => {
  const category = await db.query.categories.findFirst({
    where: {
      slug,
    },
    columns: {
      id: true,
      title: true,
      description: true,
      slug: true,
      status: true,
      depth: true,
      parentId: true,
      displayOrder: true,
      imageAltText: true,
      imageUrl: true,
      metaTitle: true,
      metaDescription: true,
      ogImageUrl: true,
      createdAt: true,
      updatedAt: true,
    },
    with: {
      parent: {
        columns: {
          id: true,
          title: true,
          description: true,
          slug: true,
          status: true,
          depth: true,
        },
      },
      children: {
        columns: {
          id: true,
          title: true,
          description: true,
          slug: true,
          status: true,
          depth: true,
          displayOrder: true,
        },
        where: {
          status: "active",
        },
      },
    },
  });

  if (!category) {
    throw new NotFoundError("Category not found.");
  }

  return category;
};

// Get all categories:
const getAllCategories = async (query: TGetAllCategoryQueryType) => {
  const qb = new DrizzleQueryBuilder(categories, query)
    .search([categories.title, categories.description, categories.slug])
    .filter({
      status: categories.status,
      parentId: categories.parentId,
      isFeatured: categories.isFeatured,
      isShowNav: categories.isShowNav,
      depth: categories.depth,
    })
    ?.sort(
      {
        displayOrder: categories.displayOrder,
        depth: categories.depth,
        status: categories.status,
        isFeatured: categories.isFeatured,
        isShowNav: categories.isShowNav,
        createdAt: categories.createdAt,
        updatedAt: categories.updatedAt,
      },
      categories.createdAt,
    )
    .paginate(10, 100);

  const { where, orderBy, limit, offset } = qb?.build();

  const parentCategory = alias(categories, "parent_category");
  const childCategory = alias(categories, "child_category");

  const [rows, countResult] = await Promise.all([
    db
      .select({
        id: categories.id,
        parentId: categories.parentId,
        parentTitle: parentCategory.title,
        title: categories.title,
        slug: categories.slug,
        status: categories.status,
        depth: categories.depth,
        childrenCount: count(childCategory.id),
        displayOrder: categories.displayOrder,
        isFeatured: categories.isFeatured,
        isShowNav: categories.isShowNav,
        createdAt: categories.createdAt,
      })
      .from(categories)
      .leftJoin(parentCategory, eq(categories.parentId, parentCategory.id))
      .leftJoin(childCategory, eq(categories.id, childCategory.parentId))
      .where(where)
      .groupBy(
        categories.id,
        parentCategory.title,
        categories.parentId,
        categories.title,
        categories.slug,
        categories.status,
        categories.depth,
        categories.displayOrder,
        categories.isFeatured,
        categories.isShowNav,
        categories.createdAt,
      )
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db
      .select({
        total: count(),
      })
      .from(categories)
      .where(where),
  ]);

  return {
    data: rows,
    meta: qb?.getMeta(countResult?.[0]?.total ?? 0),
  };
};

// Get all active categories

const getAllActiveCategories = async (
  query: TGetAllActiveCategoryQueryType,
) => {
  return getAllCategories({
    ...query,
    status: "active",
  });
};

// Get all navbar categories:
const toggleIsFeatured = async (id: string) => {
  const category = await db.query.categories.findFirst({
    where: { id },
  });

  if (!category) {
    throw new NotFoundError("Category not found.");
  }

  const nextFeatured = !category.isFeatured;

  if (nextFeatured && category.status !== "active") {
    throw new BadRequest(
      `You cannot add ${getArticle(category.status)} ${category.status} category as featured.`,
    );
  }

  const [updated] = await db
    .update(categories)
    .set({ isFeatured: nextFeatured })
    .where(
      nextFeatured
        ? and(eq(categories.id, category.id), eq(categories.status, "active"))
        : eq(categories.id, category.id),
    )
    .returning();

  if (!updated) {
    throw new BadRequest(
      "Category status changed before it could be featured.",
    );
  }

  return updated;
};

const toggleShowNavbar = async (id: string) => {
  const category = await db.query.categories.findFirst({
    where: { id },
  });

  if (!category) {
    throw new NotFoundError("Category not found.");
  }

  const nextIsShowNav = !category.isShowNav;

  if (nextIsShowNav && category.status !== "active") {
    throw new BadRequest(
      `You cannot show the navbar for ${getArticle(category.status)} ${category.status} category.`,
    );
  }

  const [updated] = await db
    .update(categories)
    .set({ isShowNav: nextIsShowNav })
    .where(
      nextIsShowNav
        ? and(eq(categories.id, category.id), eq(categories.status, "active"))
        : eq(categories.id, category.id),
    )
    .returning();

  if (!updated) {
    throw new BadRequest(
      "Category status changed before navbar visibility could be enabled.",
    );
  }

  return updated;
};

const updateStatus = async (
  id: string,
  payload: TUpdateCategoryStatusPayload,
) => {
  const nextStatus = payload.status;

  const result = await db.transaction(async (tx) => {
    const category = await tx.query.categories.findFirst({
      where: { id },
    });

    if (!category) {
      throw new NotFoundError("Category not found.");
    }

    if (category.status === nextStatus) {
      return category;
    }

    if (category.status === "archived" && nextStatus === "active") {
      throw new BadRequest(
        "Restore the archived category to inactive before activating it.",
      );
    }

    // Before attempt to active ,check parent status:
    if (
      category.parentId &&
      (nextStatus === "active" || nextStatus === "inactive")
    ) {
      const parent = await tx.query.categories.findFirst({
        where: { id: category.parentId },
      });

      if (!parent || parent.status !== "active") {
        throw new BadRequest(
          "Cannot activate or restore a category while its parent category is not active.",
        );
      }
    }

    // Before inactive or archive a category make all the sub categories
    if (nextStatus === "inactive" || nextStatus === "archived") {
      const blockingChild = await tx.query.categories.findFirst({
        where: {
          parentId: category.id,
          status: nextStatus === "inactive" ? "active" : { ne: "archived" },
        },
      });

      if (blockingChild) {
        throw new BadRequest(
          nextStatus === "inactive"
            ? "Deactivate all active subcategories before deactivating this category."
            : "Archive all subcategories before archiving this category.",
        );
      }
    }

    // Should reset Flags:
    const shouldResetFlags = nextStatus !== "active";

    const [updated] = await tx
      .update(categories)
      .set({
        status: nextStatus,
        ...(shouldResetFlags && {
          isFeatured: false,
          isShowNav: false,
        }),
      })
      .where(eq(categories.id, category.id))
      .returning();

    return updated;
  });

  return {
    ...result,
    message:
      result?.status === "active"
        ? "Category activated successfully."
        : result?.status === "inactive"
          ? "Category deactivated successfully."
          : "Category archived successfully.",
  };
};

interface INavigationCategoryDisplay {
  id: string;
  parentId: string | null;
  title: string;
  slug: string;
  imageUrl: string | null;
  imageAltText: string | null;
  depth: number;
  displayOrder: number;
  children: INavigationCategoryDisplay[];
}

const getNavbarCategoriesTree = async () => {
  const rows = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      title: categories.title,
      slug: categories.slug,
      imageUrl: categories.imageUrl,
      imageAltText: categories.imageAltText,
      depth: categories.depth,
      displayOrder: categories.displayOrder,
    })
    .from(categories)
    .where(and(eq(categories.status, "active"), eq(categories.isShowNav, true)))
    // Siblings follow the admin-defined display order (the tree is linked through the id map below)
    .orderBy(asc(categories.displayOrder), asc(categories.title));

  const categoryMap = new Map<string, INavigationCategoryDisplay>();
  const roots: INavigationCategoryDisplay[] = [];

  for (const row of rows) {
    if (categoryMap.has(row.id)) continue;
    categoryMap.set(row.id, { ...row, children: [] });
  }

  for (const node of categoryMap.values()) {
    if (node && node.parentId) {
      // get the parent node:
      const parentNode = categoryMap.get(node.parentId);

      parentNode?.children?.push(node);
    } else if (node.parentId === null) {
      roots.push(node);
    }
  }

  return roots;
};

const getCategoryStats = async () => {
  const [summary] = await db
    .select({
      totalCategories: sql<number>`count(*)::int`,
      activeCategories: sql<number>`count(*) filter (where ${categories.status} = 'active')::int`,
      inactiveCategories: sql<number>`count(*) filter (where ${categories.status} = 'inactive')::int`,
      featuredCategories: sql<number>`count(*) filter (where ${categories.isFeatured} = true)::int`,
      navbarCategories: sql<number>`count(*) filter (where ${categories.isShowNav} = true)::int`,
      rootCategories: sql<number>`count(*) filter (where ${categories.parentId} is null)::int`,
    })
    .from(categories);

  return summary!;
};

export const CategoryServices = {
  createCategory,
  updateCategoryByID,
  getCategoryByID,
  getCategoryBySlug,
  getAllCategories,
  getAllActiveCategories,
  toggleIsFeatured,
  toggleShowNavbar,
  updateStatus,
  getNavbarCategoriesTree,
  getCategoryStats,
};
