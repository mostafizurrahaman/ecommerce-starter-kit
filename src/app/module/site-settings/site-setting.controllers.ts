import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { siteSettingServices } from "./site-setting.services";
import type { TSettingKey } from "./site-setting.validations";

const getAllSiteSettings = catchAsync(async (_req, res) => {
  const result = await siteSettingServices.getAllSiteSettings();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Site settings retrieved successfully.",
    data: result,
  });
});

const getSiteSettingByKey = catchAsync(async (req, res) => {
  const key = req.params.key as TSettingKey;
  const result = await siteSettingServices.getSiteSettingByKey(key);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Site setting retrieved successfully.",
    data: result,
  });
});

const getThemePresets = catchAsync(async (_req, res) => {
  const result = await siteSettingServices.getThemePresets();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Default shadcn theme presets retrieved successfully.",
    data: result,
  });
});

const upsertSiteSetting = catchAsync(async (req, res) => {
  const key = req.params.key as TSettingKey;
  const result = await siteSettingServices.upsertSiteSetting(key, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: `Site setting "${key}" saved successfully.`,
    data: result,
  });
});

const patchSiteSetting = catchAsync(async (req, res) => {
  const key = req.params.key as TSettingKey;
  const result = await siteSettingServices.patchSiteSetting(key, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: `Site setting "${key}" updated successfully.`,
    data: result,
  });
});

const deleteSiteSettingByKey = catchAsync(async (req, res) => {
  const key = req.params.key as TSettingKey;
  const result = await siteSettingServices.deleteSiteSettingByKey(key);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: `Site setting "${key}" deleted successfully.`,
    data: result,
  });
});

export const siteSettingControllers = {
  getAllSiteSettings,
  getSiteSettingByKey,
  getThemePresets,
  upsertSiteSetting,
  patchSiteSetting,
  deleteSiteSettingByKey,
};
