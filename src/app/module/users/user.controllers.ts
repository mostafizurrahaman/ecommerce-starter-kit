import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { getUserFromRequest } from "@/app/utils/get-user-from-req";
import { userServices } from "./user.services";
import type { TGetAllUsersQuery } from "./user.validations";

const getMyProfile = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const result = await userServices.getMyProfile(user.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Profile retrieved successfully.",
    data: result,
  });
});

const updateMyProfile = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const result = await userServices.updateMyProfile(user.id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Profile updated successfully.",
    data: result,
  });
});

const deactivateMyAccount = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const result = await userServices.deactivateMyAccount(user.id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Account deactivated successfully.",
    data: result,
  });
});

const getAllUsers = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllUsersQuery;
  const result = await userServices.getAllUsers(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Users retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getUserById = catchAsync(async (req, res) => {
  const id = req.params.id as string;
  const result = await userServices.getUserById(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User retrieved successfully.",
    data: result,
  });
});

const updateUserStatus = catchAsync(async (req, res) => {
  const actor = await getUserFromRequest(req);
  const id = req.params.id as string;

  const result = await userServices.updateUserStatus(
    id,
    { id: actor.id, role: actor.role },
    req.body,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User status updated successfully.",
    data: result,
  });
});

const updateUserRole = catchAsync(async (req, res) => {
  const actor = await getUserFromRequest(req);
  const id = req.params.id as string;

  const result = await userServices.updateUserRole(id, actor.id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User role updated successfully.",
    data: result,
  });
});

const getUserStats = catchAsync(async (_req, res) => {
  const result = await userServices.getUserStats();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User stats retrieved successfully.",
    data: result,
  });
});

export const userControllers = {
  getMyProfile,
  updateMyProfile,
  deactivateMyAccount,
  getAllUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
  getUserStats,
};
