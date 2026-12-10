import express, { type Router } from "express";
import { validateRequest } from "@/app/middlewares";
import { auth } from "@/app/middlewares/auth";
import { addressControllers } from "./address.controllers";
import { addressValidations } from "./address.validations";

const router: Router = express.Router();

// Admin listing of all customer addresses (static route before /:id)
router.get(
  "/all",
  auth("super_admin", "admin", "moderator"),
  validateRequest(addressValidations.getAllAddressesAdminSchema),
  addressControllers.getAllAddressesAdmin,
);

// Authenticated user's own addresses
router.post(
  "/",
  auth(),
  validateRequest(addressValidations.createAddressSchema),
  addressControllers.createAddress,
);

router.get(
  "/",
  auth(),
  validateRequest(addressValidations.getMyAddressesSchema),
  addressControllers.getMyAddresses,
);

router.get(
  "/:id",
  auth(),
  validateRequest(addressValidations.addressIdParamsSchema),
  addressControllers.getAddressById,
);

router.patch(
  "/:id",
  auth(),
  validateRequest(addressValidations.updateAddressByIdSchema),
  addressControllers.updateAddressById,
);

router.patch(
  "/:id/default",
  auth(),
  validateRequest(addressValidations.addressIdParamsSchema),
  addressControllers.setDefaultAddress,
);

router.delete(
  "/:id",
  auth(),
  validateRequest(addressValidations.addressIdParamsSchema),
  addressControllers.deleteAddressById,
);

export const addressRoutes = router;
