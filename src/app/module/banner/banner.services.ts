import { and, desc, eq, gt, lte, sql, type SQL } from "drizzle-orm";
import { File_FOLDER_NAME } from "@/app/constants";
import { db } from "@/app/db";
import { banners } from "@/app/db/schemas";
import { BadRequest, NotFoundError } from "@/app/errors";
import { deleteFileByUrl } from "@/app/utils/cloudinary/delete-file";
import uploadFileIntoCloudinary from "@/app/utils/cloudinary/upload-file";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import { removeUndefined } from "@/app/utils/remove-undefined";
import type {
  TCreateBannerPayload,
  TGetAllBannersQuery,
  TUpdateBannerPayload,
} from "./banners.validations";

const computeBannerLifecycleStatus = (
  banner: { isActive: boolean; startsAt: Date; endsAt: Date },
  now = new Date(),
): "active" | "scheduled" | "expired" | "inactive" => {
  if (!banner.isActive) return "inactive";
  if (banner.endsAt <= now) return "expired";
  if (banner.startsAt > now) return "scheduled";
  return "active";
};

const deleteCloudinaryImageBestEffort = async (url?: string | null) => {
  if (!url || !url.includes("res.cloudinary.com")) return;
  try {
    await deleteFileByUrl(url);
  } catch {
    // Best-effort cleanup
  }
};

const createBanner = async (
  payload: TCreateBannerPayload,
  file?: Express.Multer.File,
) => {
  let imageUrl = payload.imageUrl;
  let uploadedUrl: string | undefined;

  if (file) {
    const uploaded = await uploadFileIntoCloudinary(file, File_FOLDER_NAME.MEDIA);
    if (!uploaded?.secure_url) {
      throw new BadRequest("Failed to upload banner image.");
    }
    imageUrl = uploaded.secure_url;
    uploadedUrl = uploaded.secure_url;
  }

  if (!imageUrl) {
    throw new BadRequest("Banner image file or imageUrl is required.");
  }

  try {
    const [created] = await db
      .insert(banners)
      .values({
        title: payload.title,
        imageUrl,
        startsAt: payload.startsAt,
        endsAt: payload.endsAt,
        isActive: payload.isActive,
      })
      .returning();

    return {
      ...created!,
      lifecycleStatus: computeBannerLifecycleStatus(created!),
    };
  } catch (error) {
    if (uploadedUrl) {
      await deleteCloudinaryImageBestEffort(uploadedUrl);
    }
    throw error;
  }
};

const getActiveBanners = async () => {
  const now = new Date();
  const rows = await db
    .select()
    .from(banners)
    .where(
      and(
        eq(banners.isActive, true),
        lte(banners.startsAt, now),
        gt(banners.endsAt, now),
      ),
    )
    .orderBy(desc(banners.startsAt));

  return rows.map((row) => ({
    ...row,
    lifecycleStatus: computeBannerLifecycleStatus(row, now),
  }));
};

const getAllBanners = async (query: TGetAllBannersQuery) => {
  const now = new Date();
  const extraConditions: SQL[] = [];

  if (query.lifecycleStatus === "inactive") {
    extraConditions.push(eq(banners.isActive, false));
  } else if (query.lifecycleStatus === "expired") {
    extraConditions.push(
      and(eq(banners.isActive, true), lte(banners.endsAt, now))!,
    );
  } else if (query.lifecycleStatus === "scheduled") {
    extraConditions.push(
      and(
        eq(banners.isActive, true),
        gt(banners.endsAt, now),
        gt(banners.startsAt, now),
      )!,
    );
  } else if (query.lifecycleStatus === "active") {
    extraConditions.push(
      and(
        eq(banners.isActive, true),
        lte(banners.startsAt, now),
        gt(banners.endsAt, now),
      )!,
    );
  }

  const qb = new DrizzleQueryBuilder(banners, query)
    .search([banners.title])
    .filter({
      isActive: banners.isActive,
    })
    .sort({
      title: banners.title,
      startsAt: banners.startsAt,
      endsAt: banners.endsAt,
      isActive: banners.isActive,
    })
    .paginate();

  const where = qb.getWhere(extraConditions);

  const [rows, total] = await Promise.all([
    db
      .select()
      .from(banners)
      .where(where)
      .orderBy(...qb.getOrderBy())
      .limit(qb.getPagination().limit)
      .offset(qb.getPagination().offset),
    db.$count(banners, where),
  ]);

  return {
    data: rows.map((row) => ({
      ...row,
      lifecycleStatus: computeBannerLifecycleStatus(row, now),
    })),
    meta: qb.getMeta(total),
  };
};

const getBannerById = async (id: string) => {
  const [banner] = await db
    .select()
    .from(banners)
    .where(eq(banners.id, id))
    .limit(1);

  if (!banner) {
    throw new NotFoundError("Banner not found.");
  }

  return {
    ...banner,
    lifecycleStatus: computeBannerLifecycleStatus(banner),
  };
};

const updateBannerById = async (
  id: string,
  payload: TUpdateBannerPayload,
  file?: Express.Multer.File,
) => {
  const [existing] = await db
    .select()
    .from(banners)
    .where(eq(banners.id, id))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Banner not found.");
  }

  const hasBodyFields = Object.values(payload).some((v) => v !== undefined);
  if (!hasBodyFields && !file) {
    throw new BadRequest("At least one field or image must be provided to update.");
  }

  const effectiveStartsAt = payload.startsAt ?? existing.startsAt;
  const effectiveEndsAt = payload.endsAt ?? existing.endsAt;

  if (effectiveEndsAt <= effectiveStartsAt) {
    throw new BadRequest("End date must be after start date.");
  }

  let newImageUrl = payload.imageUrl;
  let uploadedUrl: string | undefined;

  if (file) {
    const uploaded = await uploadFileIntoCloudinary(file, File_FOLDER_NAME.MEDIA);
    if (!uploaded?.secure_url) {
      throw new BadRequest("Failed to upload banner image.");
    }
    newImageUrl = uploaded.secure_url;
    uploadedUrl = uploaded.secure_url;
  }

  const updateData = removeUndefined({
    title: payload.title,
    imageUrl: newImageUrl,
    startsAt: payload.startsAt,
    endsAt: payload.endsAt,
    isActive: payload.isActive,
  });

  try {
    const [updated] = await db
      .update(banners)
      .set(updateData)
      .where(eq(banners.id, id))
      .returning();

    if (newImageUrl && newImageUrl !== existing.imageUrl) {
      await deleteCloudinaryImageBestEffort(existing.imageUrl);
    }

    return {
      ...updated!,
      lifecycleStatus: computeBannerLifecycleStatus(updated!),
    };
  } catch (error) {
    if (uploadedUrl) {
      await deleteCloudinaryImageBestEffort(uploadedUrl);
    }
    throw error;
  }
};

const deleteBannerById = async (id: string) => {
  const [deleted] = await db
    .delete(banners)
    .where(eq(banners.id, id))
    .returning();

  if (!deleted) {
    throw new NotFoundError("Banner not found.");
  }

  await deleteCloudinaryImageBestEffort(deleted.imageUrl);

  return deleted;
};

const getBannerStats = async () => {
  const now = new Date();
  const [summary] = await db
    .select({
      totalBanners: sql<number>`count(*)::int`,
      activeBanners: sql<number>`count(*) filter (where ${banners.isActive} = true and ${banners.startsAt} <= ${now} and ${banners.endsAt} > ${now})::int`,
      scheduledBanners: sql<number>`count(*) filter (where ${banners.isActive} = true and ${banners.startsAt} > ${now})::int`,
      expiredBanners: sql<number>`count(*) filter (where ${banners.isActive} = true and ${banners.endsAt} <= ${now})::int`,
      inactiveBanners: sql<number>`count(*) filter (where ${banners.isActive} = false)::int`,
    })
    .from(banners);

  return summary!;
};

export const bannerServices = {
  createBanner,
  getActiveBanners,
  getAllBanners,
  getBannerById,
  updateBannerById,
  deleteBannerById,
  getBannerStats,
};
