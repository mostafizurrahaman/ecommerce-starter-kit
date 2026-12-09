import { defineRelations } from "drizzle-orm";
import { addresses } from "../schemas/addresses";
import { attribute_values } from "../schemas/attribute_values";
import { attributes } from "../schemas/attributes";
import { banners } from "../schemas/banner";
import { brands } from "../schemas/brand";
import { cart_items } from "../schemas/cart_items";
import { carts } from "../schemas/carts";
import { categories } from "../schemas/categories";
import { categoryAttributes } from "../schemas/category-attributes";
import { couponUsages } from "../schemas/coupon-usages";
import { coupons } from "../schemas/coupons";
import { mediaUploads } from "../schemas/media-uploads";
import { orderItems } from "../schemas/order-items";
import { orders } from "../schemas/orders";
import { otps } from "../schemas/otp";
import { productImages } from "../schemas/product-images";
import { products } from "../schemas/products";
import { siteSettings } from "../schemas/site-settings";
import { users } from "../schemas/users";
import { variantAttributeValues } from "../schemas/variant-attribute-values";
import { variants } from "../schemas/variants";
import { visitorActivities } from "../schemas/visitors";

export const relations = defineRelations(
  {
    addresses,
    attribute_values,
    attributes,
    banners,
    brands,
    cart_items,
    carts,
    categories,
    categoryAttributes,
    couponUsages,
    coupons,
    mediaUploads,
    orderItems,
    orders,
    otps,
    productImages,
    products,
    siteSettings,
    users,
    variantAttributeValues,
    variants,
    visitorActivities,
  },
  (r) => ({
    addresses: {
      user: r.one.users({
        from: r.addresses.userId,
        to: r.users.id,
      }),
      orders: r.many.orders(),
    },

    attribute_values: {
      attribute: r.one.attributes({
        from: r.attribute_values.attributeId,
        to: r.attributes.id,
      }),
      productVariants: r.many.variantAttributeValues(),
    },

    attributes: {
      attributeValues: r.many.attribute_values(),
      categories: r.many.categoryAttributes(),
    },

    brands: {
      products: r.many.products(),
    },

    categories: {
      parent: r.one.categories({
        from: r.categories.parentId,
        to: r.categories.id,
      }),
      children: r.many.categories({
        from: r.categories.id,
        to: r.categories.parentId,
      }),
      products: r.many.products(),
      categoryAttributes: r.many.categoryAttributes(),
    },

    cart_items: {
      cart: r.one.carts({
        from: r.cart_items.cartId,
        to: r.carts.id,
        optional: false,
      }),
      variant: r.one.variants({
        from: r.cart_items.variantId,
        to: r.variants.id,
        optional: false,
      }),
    },

    carts: {
      user: r.one.users({
        from: r.carts.userId,
        to: r.users.id,
        optional: true,
      }),
      coupon: r.one.coupons({
        from: r.carts.couponId,
        to: r.coupons.id,
        optional: true,
      }),
      cartItems: r.many.cart_items(),
    },

    categoryAttributes: {
      category: r.one.categories({
        from: r.categoryAttributes.categoryId,
        to: r.categories.id,
        optional: false,
      }),
      attribute: r.one.attributes({
        from: r.categoryAttributes.attributeId,
        to: r.attributes.id,
        optional: false,
      }),
    },

    coupons: {
      carts: r.many.carts(),
      orders: r.many.orders(),
      couponUsages: r.many.couponUsages(),
    },

    couponUsages: {
      coupon: r.one.coupons({
        from: r.couponUsages.couponId,
        to: r.coupons.id,
        optional: false,
      }),
      user: r.one.users({
        from: r.couponUsages.userId,
        to: r.users.id,
      }),
      order: r.one.orders({
        from: r.couponUsages.orderId,
        to: r.orders.id,
        optional: false,
      }),
    },

    mediaUploads: {
      uploader: r.one.users({
        from: r.mediaUploads.uploadedBy,
        to: r.users.id,
      }),
      product: r.one.products({
        from: r.mediaUploads.productId,
        to: r.products.id,
      }),
    },

    orders: {
      user: r.one.users({
        from: r.orders.userId,
        to: r.users.id,
      }),
      address: r.one.addresses({
        from: r.orders.addressId,
        to: r.addresses.id,
      }),
      coupon: r.one.coupons({
        from: r.orders.couponId,
        to: r.coupons.id,
      }),
      orderItems: r.many.orderItems(),
      couponUsages: r.many.couponUsages(),
    },

    orderItems: {
      order: r.one.orders({
        from: r.orderItems.orderId,
        to: r.orders.id,
        optional: false,
      }),
      variant: r.one.variants({
        from: r.orderItems.variantId,
        to: r.variants.id,
      }),
    },

    otps: {
      user: r.one.users({
        from: r.otps.userId,
        to: r.users.id,
        optional: false,
      }),
    },

    productImages: {
      product: r.one.products({
        from: r.productImages.productId,
        to: r.products.id,
        optional: false,
      }),
      variant: r.one.variants({
        from: r.productImages.variantId,
        to: r.variants.id,
      }),
    },

    products: {
      user: r.one.users({
        from: r.products.createdBy,
        to: r.users.id,
      }),
      brand: r.one.brands({
        from: r.products.brandId,
        to: r.brands.id,
      }),
      category: r.one.categories({
        from: r.products.categoryId,
        to: r.categories.id,
        optional: false,
      }),
      variants: r.many.variants(),
      images: r.many.productImages(),
      mediaUploads: r.many.mediaUploads(),
    },

    variants: {
      product: r.one.products({
        from: r.variants.productId,
        to: r.products.id,
        optional: false,
      }),
      orders: r.many.orderItems(),
      images: r.many.productImages(),
      cartItems: r.many.cart_items(),
      attributeValues: r.many.variantAttributeValues(),
    },

    users: {
      otp: r.one.otps({
        from: r.users.id,
        to: r.otps.userId,
      }),
      addresses: r.many.addresses(),
      cart: r.one.carts({
        from: r.users.id,
        to: r.carts.userId,
      }),
      couponUsages: r.many.couponUsages(),
      orders: r.many.orders(),
      products: r.many.products(),
      mediaUploads: r.many.mediaUploads(),
      visitorActivities: r.many.visitorActivities(),
    },

    visitorActivities: {
      user: r.one.users({
        from: r.visitorActivities.userId,
        to: r.users.id,
      }),
    },

    variantAttributeValues: {
      productVariant: r.one.variants({
        from: r.variantAttributeValues.variantId,
        to: r.variants.id,
        optional: false,
      }),
      productAttributeValue: r.one.attribute_values({
        from: r.variantAttributeValues.attributeValueId,
        to: r.attribute_values.id,
        optional: false,
      }),
    },
  }),
);
