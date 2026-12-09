import { desc, eq, lte } from "drizzle-orm";
import { db } from "@/app/db";
import { orders, products, variants } from "@/app/db/schemas";
import { analyticsServices } from "@/app/module/analytics/analytics.services";
import { bannerServices } from "@/app/module/banner/banner.services";
import { brandServices } from "@/app/module/brand/brand.services";
import { CategoryServices } from "@/app/module/categories/category.services";
import { couponServices } from "@/app/module/coupons/coupon.services";
import { mediaUploadServices } from "@/app/module/media-uploads/media-upload.services";
import { orderServices } from "@/app/module/orders/order.services";
import { productServices } from "@/app/module/products/product.services";
import { userServices } from "@/app/module/users/user.services";

const getAdminOverview = async () => {
  const [
    orderStats,
    productStats,
    userStats,
    couponStats,
    categoryStats,
    brandStats,
    bannerStats,
    mediaUploadStats,
    visitorStats,
    recentOrders,
    lowStockVariants,
  ] = await Promise.all([
    orderServices.getOrderStats(),
    productServices.getProductStats(),
    userServices.getUserStats(),
    couponServices.getCouponStats(),
    CategoryServices.getCategoryStats(),
    brandServices.getBrandStats(),
    bannerServices.getBannerStats(),
    mediaUploadServices.getMediaUploadStats(),
    analyticsServices.getLiveVisitorSummary(),
    db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        customerName: orders.customerName,
        customerPhone: orders.customerPhone,
        totalAmount: orders.totalAmount,
        orderStatus: orders.orderStatus,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .orderBy(desc(orders.createdAt))
      .limit(5),
    db
      .select({
        id: variants.id,
        sku: variants.sku,
        title: variants.title,
        stockQuantity: variants.stockQuantity,
        lowStockThreshold: variants.lowStockThreshold,
        productId: products.id,
        productTitle: products.title,
      })
      .from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .where(lte(variants.stockQuantity, variants.lowStockThreshold))
      .orderBy(variants.stockQuantity)
      .limit(10),
  ]);

  return {
    orders: orderStats,
    products: productStats,
    users: userStats,
    coupons: couponStats,
    categories: categoryStats,
    brands: brandStats,
    banners: bannerStats,
    mediaUploads: mediaUploadStats,
    visitors: visitorStats,
    recentOrders,
    lowStockVariants,
  };
};

export const dashboardServices = {
  getAdminOverview,
};
