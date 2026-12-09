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
];

routes.forEach((route) => router.use(route.path, route.route));

export const allRoutes = router;
