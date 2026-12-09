import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { getUserFromRequest } from "@/app/utils/get-user-from-req";
import { mediaUploadServices } from "./media-upload.services";
import type {
  TCleanupPendingMediaQuery,
  TGetAllMediaUploadsQuery,
} from "./media-upload.validations";

const uploadMediaFiles = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const files = (req.files as Express.Multer.File[]) ?? [];

  const result = await mediaUploadServices.uploadMediaFiles(
    user.id,
    req.body.productId,
    files,
  );

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Media files uploaded successfully.",
    data: result,
  });
});

const getAllMediaUploads = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllMediaUploadsQuery;
  const result = await mediaUploadServices.getAllMediaUploads(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Media uploads retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getMediaUploadById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await mediaUploadServices.getMediaUploadById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Media upload retrieved successfully.",
    data: result,
  });
});

const updateMediaStatus = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await mediaUploadServices.updateMediaStatus(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Media upload status updated successfully.",
    data: result,
  });
});

const deleteMediaUpload = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await mediaUploadServices.deleteMediaUpload(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Media upload deleted successfully.",
    data: result,
  });
});

const cleanupPendingMedia = catchAsync(async (req, res) => {
  const query = req.validQuery as TCleanupPendingMediaQuery;
  const result = await mediaUploadServices.cleanupPendingMedia(
    query.olderThanHours,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Stale pending media uploads cleaned up successfully.",
    data: result,
  });
});

const getMediaUploadStats = catchAsync(async (_req, res) => {
  const result = await mediaUploadServices.getMediaUploadStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Media upload stats retrieved successfully.",
    data: result,
  });
});

export const mediaUploadControllers = {
  uploadMediaFiles,
  getAllMediaUploads,
  getMediaUploadById,
  updateMediaStatus,
  deleteMediaUpload,
  cleanupPendingMedia,
  getMediaUploadStats,
};
