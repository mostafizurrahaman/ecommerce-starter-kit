import express, { Router } from "express";

import { categoryRoutes } from "../module/categories/category.routes";
import { brandRoutes } from "../module/brand/brand.routes";
import { authRoutes } from "../module/Auth";

const router: Router = express();

const routes = [
  {
    path: "/auth",
    route: authRoutes,
  },
  {
    path: "/categories",
    route: categoryRoutes,
  },
  {
    path: "/brands",
    route: brandRoutes,
  },
];

routes.forEach((route) => router.use(route.path, route.route));

export const allRoutes = router;
