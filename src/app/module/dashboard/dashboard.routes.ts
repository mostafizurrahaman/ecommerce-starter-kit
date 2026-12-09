import express, { type Router } from "express";
import { auth } from "@/app/middlewares/auth";
import { dashboardControllers } from "./dashboard.controllers";

const router: Router = express.Router();

router.get(
  "/overview",
  auth("super_admin", "admin", "moderator"),
  dashboardControllers.getAdminOverview,
);

export const dashboardRoutes = router;
