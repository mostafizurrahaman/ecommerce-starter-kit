import express, { Router } from "express";

import { categoryRoutes } from "../module/categories/category.routes";
import { brandRoutes } from "../module/brand/brand.routes";
import { authRoutes } from "../module/Auth";
import { attributeRoutes } from "../module/attributes/attribute.routes";
import { productRoutes } from "../module/products/product.routes";
import { couponRoutes } from "../module/coupons/coupon.routes";
import { cartRoutes } from "../module/carts/cart.routes";
import { siteSettingRoutes } from "../module/site-settings/site-setting.routes";
import { addressRoutes } from "../module/addresses/address.routes";
import { bannerRoutes } from "../module/banner/banner.routes";
import { mediaUploadRoutes } from "../module/media-uploads/media-upload.routes";
import { userRoutes } from "../module/users/user.routes";
import { orderRoutes } from "../module/orders/order.routes";
import { dashboardRoutes } from "../module/dashboard/dashboard.routes";
import { analyticsRoutes } from "../module/analytics/analytics.routes";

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
  {
    path: "/attributes",
    route: attributeRoutes,
  },
  {
    path: "/products",
    route: productRoutes,
  },
  {
    path: "/coupons",
    route: couponRoutes,
  },
  {
    path: "/carts",
    route: cartRoutes,
  },
  {
    path: "/site-settings",
    route: siteSettingRoutes,
  },
  {
    path: "/addresses",
    route: addressRoutes,
  },
  {
    path: "/banners",
    route: bannerRoutes,
  },
  {
    path: "/media-uploads",
    route: mediaUploadRoutes,
  },
  {
    path: "/users",
    route: userRoutes,
  },
  {
    path: "/orders",
    route: orderRoutes,
  },
  {
    path: "/dashboard",
    route: dashboardRoutes,
  },
  {
    path: "/analytics",
    route: analyticsRoutes,
  },
];

routes.forEach((route) => router.use(route.path, route.route));

export const allRoutes = router;
