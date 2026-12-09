import httpStatus from "@/app/constants/http-status";
import { resolveVisitorIdentity } from "@/app/middlewares/track-visitor";
import { catchAsync, sendResponse } from "@/app/utils";
import { analyticsServices } from "./analytics.services";
import type { TGetVisitorAnalyticsQuery } from "./analytics.validations";

const recordHeartbeat = catchAsync(async (req, res) => {
  const { visitorKey, userId } = resolveVisitorIdentity(
    req,
    req.body?.visitorId,
  );
  const result = await analyticsServices.recordHeartbeat(visitorKey, userId);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Visitor heartbeat recorded.",
    data: result,
  });
});

const getVisitorAnalytics = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetVisitorAnalyticsQuery;
  const result = await analyticsServices.getVisitorAnalytics(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Visitor analytics retrieved successfully.",
    data: result,
  });
});

export const analyticsControllers = {
  recordHeartbeat,
  getVisitorAnalytics,
};
