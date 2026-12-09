import { asc, eq } from "drizzle-orm";
import type { Request } from "express";
import { db, type TDb } from "@/app/db";
import {
  cart_items,
  carts,
  categories,
  coupons,
  products,
  variants,
} from "@/app/db/schemas";
import {
  formatCouponMoney,
  resolveOptionalAuthUserId,
  validateAndCalculateCouponDiscount,
} from "@/app/module/coupons/coupon.utils";
import { attachAttributesToVariants } from "@/app/module/products/product.utils";

export const CART_SESSION_COOKIE_NAME = "cartSessionToken";

export interface ICartActor {
  userId?: string;
  sessionToken?: string;
}

export const extractSessionToken = (req: Request): string | undefined => {
  const headerToken = req.headers["x-session-token"];
  if (typeof headerToken === "string" && headerToken.trim().length > 0) {
    return headerToken.trim().slice(0, 255);
  }

  const cookieToken = req.cookies?.[CART_SESSION_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim().length > 0) {
    return cookieToken.trim().slice(0, 255);
  }

  return undefined;
};

export const resolveCartActor = async (req: Request): Promise<ICartActor> => {
  const userId = await resolveOptionalAuthUserId(req);
  const sessionToken = extractSessionToken(req);

  return {
    userId,
    sessionToken,
  };
};

export const getCartSubtotal = async (
  executor: Pick<TDb, "select">,
  cartId: string,
): Promise<number> => {
  const rows = await executor
    .select({
      quantity: cart_items.quantity,
      price: variants.price,
      isVariantActive: variants.isActive,
      stockQuantity: variants.stockQuantity,
      productStatus: products.status,
      categoryStatus: categories.status,
    })
    .from(cart_items)
    .innerJoin(variants, eq(variants.id, cart_items.variantId))
    .innerJoin(products, eq(products.id, variants.productId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(cart_items.cartId, cartId));

  let subtotal = 0;
  for (const row of rows) {
    const isAvailable =
      row.isVariantActive &&
      row.productStatus === "active" &&
      row.categoryStatus === "active" &&
      row.stockQuantity > 0;

    if (!isAvailable) continue;

    const billableQty = Math.min(row.quantity, row.stockQuantity);
    subtotal += Number(row.price) * billableQty;
  }

  return Number(subtotal.toFixed(2));
};

export const recalculateCartCoupon = async (
  executor: Pick<TDb, "select" | "update">,
  cartId: string,
  userId?: string | null,
  couponId?: string | null,
): Promise<{ couponRemovedReason?: string }> => {
  if (!couponId) {
    return {};
  }

  const subtotal = await getCartSubtotal(executor, cartId);

  if (subtotal <= 0) {
    await executor
      .update(carts)
      .set({
        couponId: null,
        discountAmount: "0.00",
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cartId));

    return {
      couponRemovedReason: "Coupon removed because the cart has no available items.",
    };
  }

  const [coupon] = await executor
    .select({ id: coupons.id, code: coupons.code })
    .from(coupons)
    .where(eq(coupons.id, couponId))
    .limit(1);

  if (!coupon) {
    await executor
      .update(carts)
      .set({
        couponId: null,
        discountAmount: "0.00",
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cartId));

    return { couponRemovedReason: "Applied coupon no longer exists." };
  }

  try {
    const { discountAmount } = await validateAndCalculateCouponDiscount({
      code: coupon.code,
      subtotal,
      userId,
      executor,
    });

    await executor
      .update(carts)
      .set({
        discountAmount: formatCouponMoney(discountAmount),
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cartId));

    return {};
  } catch (error) {
    await executor
      .update(carts)
      .set({
        couponId: null,
        discountAmount: "0.00",
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cartId));

    return {
      couponRemovedReason:
        error instanceof Error
          ? error.message
          : "Applied coupon is no longer valid for this cart.",
    };
  }
};

export const buildEmptyCartResponse = (sessionToken?: string) => ({
  id: null,
  sessionToken: sessionToken ?? null,
  coupon: null,
  items: [],
  totalItems: 0,
  totalQuantity: 0,
  subtotal: 0,
  discountAmount: 0,
  finalTotal: 0,
  warnings: [] as string[],
});

export const buildEnrichedCartResponse = async (
  cartRow: typeof carts.$inferSelect,
  couponRemovedReason?: string,
) => {
  const [itemRows, couponRow] = await Promise.all([
    db
      .select({
        cartItemId: cart_items.id,
        quantity: cart_items.quantity,
        variantId: variants.id,
        sku: variants.sku,
        variantTitle: variants.title,
        price: variants.price,
        originalPrice: variants.originalPrice,
        stockQuantity: variants.stockQuantity,
        isVariantActive: variants.isActive,
        productId: products.id,
        productTitle: products.title,
        productSlug: products.slug,
        thumbnailUrl: products.thumbnailUrl,
        productStatus: products.status,
        categoryStatus: categories.status,
      })
      .from(cart_items)
      .innerJoin(variants, eq(variants.id, cart_items.variantId))
      .innerJoin(products, eq(products.id, variants.productId))
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(eq(cart_items.cartId, cartRow.id))
      .orderBy(asc(cart_items.id)),
    cartRow.couponId
      ? db
          .select({
            id: coupons.id,
            code: coupons.code,
            discountType: coupons.discountType,
            discountValue: coupons.discountValue,
            maxDiscountAmount: coupons.maxDiscountAmount,
            minOrderAmount: coupons.minOrderAmount,
          })
          .from(coupons)
          .where(eq(coupons.id, cartRow.couponId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  const variantAttributesList = await attachAttributesToVariants(
    itemRows.map((row) => ({ id: row.variantId })),
  );

  const attrsByVariantId = new Map(
    variantAttributesList.map((v) => [v.id, v.attributeValues]),
  );

  const warnings: string[] = [];
  if (couponRemovedReason) {
    warnings.push(couponRemovedReason);
  }

  let subtotal = 0;
  let totalQuantity = 0;

  const items = itemRows.map((row) => {
    let unavailableReason: string | null = null;
    if (row.productStatus !== "active" || row.categoryStatus !== "active") {
      unavailableReason = "Product is no longer available.";
    } else if (!row.isVariantActive) {
      unavailableReason = "Selected variant is currently unavailable.";
    } else if (row.stockQuantity <= 0) {
      unavailableReason = "Out of stock.";
    } else if (row.quantity > row.stockQuantity) {
      unavailableReason = `Only ${row.stockQuantity} unit(s) left in stock.`;
    }

    const isAvailable = unavailableReason === null;
    if (unavailableReason) {
      warnings.push(`${row.productTitle}: ${unavailableReason}`);
    }

    const unitPrice = Number(row.price);
    const lineTotal = Number((unitPrice * row.quantity).toFixed(2));

    if (
      row.productStatus === "active" &&
      row.categoryStatus === "active" &&
      row.isVariantActive &&
      row.stockQuantity > 0
    ) {
      subtotal += unitPrice * Math.min(row.quantity, row.stockQuantity);
    }

    totalQuantity += row.quantity;

    return {
      id: row.cartItemId,
      quantity: row.quantity,
      unitPrice,
      originalPrice:
        row.originalPrice !== null ? Number(row.originalPrice) : null,
      lineTotal,
      isAvailable,
      unavailableReason,
      availableStock: row.stockQuantity,
      product: {
        id: row.productId,
        title: row.productTitle,
        slug: row.productSlug,
        thumbnailUrl: row.thumbnailUrl,
        status: row.productStatus,
      },
      variant: {
        id: row.variantId,
        sku: row.sku,
        title: row.variantTitle,
        attributeValues: attrsByVariantId.get(row.variantId) ?? [],
      },
    };
  });

  subtotal = Number(subtotal.toFixed(2));
  const discountAmount = Number(
    Math.min(Number(cartRow.discountAmount), subtotal).toFixed(2),
  );
  const finalTotal = Number(Math.max(0, subtotal - discountAmount).toFixed(2));

  return {
    id: cartRow.id,
    sessionToken: cartRow.sessionToken,
    coupon: couponRow[0] ?? null,
    items,
    totalItems: items.length,
    totalQuantity,
    subtotal,
    discountAmount,
    finalTotal,
    warnings,
  };
};
