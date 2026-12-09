import { v2 as cloudinary } from "cloudinary";
import { and, eq, lt, sql } from "drizzle-orm";
import { File_FOLDER_NAME } from "@/app/constants";
import { db } from "@/app/db";
import { mediaUploads, products } from "@/app/db/schemas";
import { BadRequest, NotFoundError } from "@/app/errors";
import uploadFileIntoCloudinary from "@/app/utils/cloudinary/upload-file";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import type {
  TGetAllMediaUploadsQuery,
  TUpdateMediaStatusPayload,
} from "./media-upload.validations";

const destroyCloudinaryAssetBestEffort = async (publicId: string) => {
  try {
    await cloudinary.uploader.destroy(publicId, { invalidate: true });
  } catch {
    // Best-effort cleanup; avoid masking primary errors or blocking DB delete
  }
};

const uploadMediaFiles = async (
  uploadedBy: string,
  productId: string,
  files: Express.Multer.File[],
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

  const uploadedAssets: Array<{ url: string; publicId: string }> = [];

  try {
    for (const file of files) {
      const result = await uploadFileIntoCloudinary(
        file,
        File_FOLDER_NAME.MEDIA,
      );
      if (!result?.secure_url || !result?.public_id) {
        throw new BadRequest("Failed to upload media file to Cloudinary.");
      }
      uploadedAssets.push({
        url: result.secure_url,
        publicId: result.public_id,
      });
    }

    const inserted = await db
      .insert(mediaUploads)
      .values(
        uploadedAssets.map((asset) => ({
          uploadedBy,
          productId,
          url: asset.url,
          publicId: asset.publicId,
          status: "pending" as const,
        })),
      )
      .returning();

    return inserted;
  } catch (error) {
    await Promise.all(
      uploadedAssets.map((asset) =>
        destroyCloudinaryAssetBestEffort(asset.publicId),
      ),
    );
    throw error;
  }
};

const getAllMediaUploads = async (query: TGetAllMediaUploadsQuery) => {
  const qb = new DrizzleQueryBuilder(mediaUploads, query)
    .search([mediaUploads.publicId, mediaUploads.url])
    .filter({
      productId: mediaUploads.productId,
      uploadedBy: mediaUploads.uploadedBy,
      status: mediaUploads.status,
    })
    .sort({
      status: mediaUploads.status,
      createdAt: mediaUploads.createdAt,
      updatedAt: mediaUploads.updatedAt,
    })
    .paginate();

  const where = qb.getWhere();

  const [data, total] = await Promise.all([
    db
      .select()
      .from(mediaUploads)
      .where(where)
      .orderBy(...qb.getOrderBy())
      .limit(qb.getPagination().limit)
      .offset(qb.getPagination().offset),
    db.$count(mediaUploads, where),
  ]);

  return {
    data,
    meta: qb.getMeta(total),
  };
};

const getMediaUploadById = async (id: string) => {
  const [media] = await db
    .select()
    .from(mediaUploads)
    .where(eq(mediaUploads.id, id))
    .limit(1);

  if (!media) {
    throw new NotFoundError("Media upload not found.");
  }

  return media;
};

const updateMediaStatus = async (
  id: string,
  payload: TUpdateMediaStatusPayload,
) => {
  const [existing] = await db
    .select({ id: mediaUploads.id })
    .from(mediaUploads)
    .where(eq(mediaUploads.id, id))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Media upload not found.");
  }

  const [updated] = await db
    .update(mediaUploads)
    .set({
      status: payload.status,
      updatedAt: new Date(),
    })
    .where(eq(mediaUploads.id, id))
    .returning();

  return updated!;
};

const deleteMediaUpload = async (id: string) => {
  const [deleted] = await db
    .delete(mediaUploads)
    .where(eq(mediaUploads.id, id))
    .returning();

  if (!deleted) {
    throw new NotFoundError("Media upload not found.");
  }

  await destroyCloudinaryAssetBestEffort(deleted.publicId);

  return deleted;
};

const cleanupPendingMedia = async (olderThanHours: number) => {
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);

  const staleMedia = await db
    .select()
    .from(mediaUploads)
    .where(
      and(
        eq(mediaUploads.status, "pending"),
        lt(mediaUploads.createdAt, cutoff),
      ),
    );

  if (staleMedia.length === 0) {
    return {
      deletedCount: 0,
      cutoff,
    };
  }

  const deletedRows = await db
    .delete(mediaUploads)
    .where(
      and(
        eq(mediaUploads.status, "pending"),
        lt(mediaUploads.createdAt, cutoff),
      ),
    )
    .returning();

  await Promise.all(
    deletedRows.map((row) => destroyCloudinaryAssetBestEffort(row.publicId)),
  );

  return {
    deletedCount: deletedRows.length,
    cutoff,
  };
};

const getMediaUploadStats = async () => {
  const [summary] = await db
    .select({
      totalMedia: sql<number>`count(*)::int`,
      pendingMedia: sql<number>`count(*) filter (where ${mediaUploads.status} = 'pending')::int`,
      attachedMedia: sql<number>`count(*) filter (where ${mediaUploads.status} = 'attached')::int`,
    })
    .from(mediaUploads);

  return summary!;
};

export const mediaUploadServices = {
  uploadMediaFiles,
  getAllMediaUploads,
  getMediaUploadById,
  updateMediaStatus,
  deleteMediaUpload,
  cleanupPendingMedia,
  getMediaUploadStats,
};
