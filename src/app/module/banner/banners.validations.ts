import z from "zod";
import { bannerSortableFields } from "@/app/constants";
import {
  enumString,
  getBaseQuerySchema,
  requiredStrBoolean,
  requiredString,
  urlString,
} from "@/app/utils";
import { requiredUUID } from "@/app/utils/zod/uuid";

export const bannerLifecycleStatuses = [
  "active",
  "scheduled",
  "expired",
  "inactive",
] as const;

const createBannerSchema = z.object({
  body: z
    .object({
      title: requiredString("Title").max(255, {
        message: "Title cannot exceed 255 characters",
      }),
      imageUrl: urlString("Image URL").optional(),
      startsAt: z.coerce.date({
        message: "Start date must be a valid date",
      }),
      endsAt: z.coerce.date({
        message: "End date must be a valid date",
      }),
      isActive: requiredStrBoolean("isActive").optional().default(true),
    })
    .refine((data) => data.endsAt > data.startsAt, {
      message: "End date must be after start date",
      path: ["endsAt"],
    }),
});

const updateBannerSchema = z.object({
  params: z.object({
    id: requiredUUID("Banner"),
  }),
  body: z
    .object({
      title: requiredString("Title")
        .max(255, { message: "Title cannot exceed 255 characters" })
        .optional(),
      imageUrl: urlString("Image URL").optional(),
      startsAt: z.coerce
        .date({ message: "Start date must be a valid date" })
        .optional(),
      endsAt: z.coerce
        .date({ message: "End date must be a valid date" })
        .optional(),
      isActive: requiredStrBoolean("isActive").optional(),
    })
    .refine(
      (data) => {
        if (data.startsAt && data.endsAt) {
          return data.endsAt > data.startsAt;
        }
        return true;
      },
      {
        message: "End date must be after start date",
        path: ["endsAt"],
      },
    ),
});

const bannerIdParamsSchema = z.object({
  params: z.object({
    id: requiredUUID("Banner"),
  }),
});

const getAllBannersSchema = z.object({
  query: z.object({
    ...getBaseQuerySchema(bannerSortableFields, "startsAt"),
    isActive: requiredStrBoolean("isActive").optional(),
    lifecycleStatus: enumString(
      bannerLifecycleStatuses,
      "Lifecycle status",
    ).optional(),
  }),
});

export const bannerValidations = {
  createBannerSchema,
  updateBannerSchema,
  bannerIdParamsSchema,
  getAllBannersSchema,
};

export type TCreateBannerPayload = z.infer<
  typeof createBannerSchema.shape.body
>;
export type TUpdateBannerPayload = z.infer<
  typeof updateBannerSchema.shape.body
>;
export type TGetAllBannersQuery = z.infer<
  typeof getAllBannersSchema.shape.query
>;
