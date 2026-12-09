import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { dashboardServices } from "./dashboard.services";

const getAdminOverview = catchAsync(async (_req, res) => {
  const result = await dashboardServices.getAdminOverview();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Dashboard overview retrieved successfully.",
    data: result,
  });
});

export const dashboardControllers = {
  getAdminOverview,
};
