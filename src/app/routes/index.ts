import express, { Router } from "express";
import { authRoutes } from "../module/auth";
import { categoryRoutes } from "../module/categories/category.routes";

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
];

routes.forEach((route) => router.use(route.path, route.route));

export const allRoutes = router;
