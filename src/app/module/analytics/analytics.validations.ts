import z from "zod";
import {
  enumString,
  optionalDate,
  preprocessNullString,
  requiredNumber,
  requiredString,
} from "@/app/utils";

export const visitorAnalyticsPeriods = [
  "hourly",
  "weekly",
  "monthly",
  "yearly",
] as const;

export type TVisitorAnalyticsPeriod = (typeof visitorAnalyticsPeriods)[number];

const heartbeatSchema = z.object({
  body: z
    .object({
      visitorId: preprocessNullString(
        requiredString("Visitor ID").max(100, { message: "Visitor ID cannot exceed 100 characters" }).optional(),
      ),
    })
    .optional()
    .default({ visitorId: undefined }),
});

const getVisitorAnalyticsSchema = z.object({
  query: z
    .object({
      period: enumString(visitorAnalyticsPeriods, "Period")
        .optional()
        .default("hourly"),
      date: optionalDate("Date"),
      startDate: optionalDate("Start date"),
      endDate: optionalDate("End date"),
      activeWindowMinutes: requiredNumber("Active window minutes")
        .int({ message: "Active window minutes must be a whole number" })
        .min(1, { message: "Active window minutes must be at least 1" })
        .max(60, { message: "Active window minutes cannot exceed 60" })
        .optional()
        .default(1),
    })
    .refine(
      (data) => {
        if (data.startDate && data.endDate) {
          return new Date(data.endDate) >= new Date(data.startDate);
        }
        return true;
      },
      {
        message: "End date must be on or after start date",
        path: ["endDate"],
      },
    ),
});

export const analyticsValidations = {
  heartbeatSchema,
  getVisitorAnalyticsSchema,
};

export type THeartbeatPayload = z.infer<typeof heartbeatSchema.shape.body>;
export type TGetVisitorAnalyticsQuery = z.infer<
  typeof getVisitorAnalyticsSchema.shape.query
>;
