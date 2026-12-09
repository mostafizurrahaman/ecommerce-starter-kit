import z from "zod";
import { mediaUploadSortableFields } from "@/app/constants";
import { mediaStatusEnum } from "@/app/db/schemas";
import {
  enumString,
  getBaseQuerySchema,
  preprocessNullString,
  requiredNumber,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

const uploadMediaSchema = z.object({
  body: z.object({
    productId: requiredUUID("Product"),
  }),
});

const getAllMediaUploadsSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(mediaUploadSortableFields, "createdAt"),
    productId: preprocessNullString(requiredUUID("Product").optional()),
    uploadedBy: preprocessNullString(requiredUUID("Uploader").optional()),
    status: enumString(mediaStatusEnum.enumValues, "Media status").optional(),
  }),
});

const mediaIdParamsSchema = z.object({
  params: z.object({
    id: requiredUUID("Media upload"),
  }),
});

const updateMediaStatusSchema = z.object({
  params: z.object({
    id: requiredUUID("Media upload"),
  }),
  body: z.object({
    status: enumString(mediaStatusEnum.enumValues, "Media status"),
  }),
});

const cleanupPendingMediaSchema = z.object({
  query: z.object({
    olderThanHours: requiredNumber("Older than hours")
      .int({ message: "Older than hours must be a whole number" })
      .min(1, { message: "Older than hours must be at least 1" })
      .max(720, { message: "Older than hours cannot exceed 720" })
      .optional()
      .default(24),
  }),
});

export const mediaUploadValidations = {
  uploadMediaSchema,
  getAllMediaUploadsSchema,
  mediaIdParamsSchema,
  updateMediaStatusSchema,
  cleanupPendingMediaSchema,
};

export type TUploadMediaPayload = z.infer<typeof uploadMediaSchema.shape.body>;
export type TGetAllMediaUploadsQuery = z.infer<
  typeof getAllMediaUploadsSchema.shape.query
>;
export type TUpdateMediaStatusPayload = z.infer<
  typeof updateMediaStatusSchema.shape.body
>;
export type TCleanupPendingMediaQuery = z.infer<
  typeof cleanupPendingMediaSchema.shape.query
>;
