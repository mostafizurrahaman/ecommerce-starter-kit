import httpStatus from "@/app/constants/http-status";
import { catchAsync, sendResponse } from "@/app/utils";
import { getUserFromRequest } from "@/app/utils/get-user-from-req";
import { addressServices } from "./address.services";
import type {
  TGetAllAddressesAdminQuery,
  TGetMyAddressesQuery,
} from "./address.validations";

const createAddress = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const result = await addressServices.createAddress(user.id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Address created successfully.",
    data: result,
  });
});

const getMyAddresses = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const query = req.validQuery as TGetMyAddressesQuery;
  const result = await addressServices.getMyAddresses(user.id, query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Addresses retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getAllAddressesAdmin = catchAsync(async (req, res) => {
  const query = req.validQuery as TGetAllAddressesAdminQuery;
  const result = await addressServices.getAllAddressesAdmin(query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "All addresses retrieved successfully.",
    data: result.data,
    meta: result.meta,
  });
});

const getAddressById = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const id = req.params.id as string;
  const isAdminOrModerator = ["super_admin", "admin", "moderator"].includes(
    user.role,
  );

  const result = await addressServices.getAddressById(
    id,
    user.id,
    isAdminOrModerator,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Address retrieved successfully.",
    data: result,
  });
});

const updateAddressById = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const id = req.params.id as string;

  const result = await addressServices.updateAddressById(id, user.id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Address updated successfully.",
    data: result,
  });
});

const deleteAddressById = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const id = req.params.id as string;

  const result = await addressServices.deleteAddressById(id, user.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Address deleted successfully.",
    data: result,
  });
});

const setDefaultAddress = catchAsync(async (req, res) => {
  const user = await getUserFromRequest(req);
  const id = req.params.id as string;

  const result = await addressServices.setDefaultAddress(id, user.id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Default address updated successfully.",
    data: result,
  });
});

export const addressControllers = {
  createAddress,
  getMyAddresses,
  getAllAddressesAdmin,
  getAddressById,
  updateAddressById,
  deleteAddressById,
  setDefaultAddress,
};
