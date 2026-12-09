import crypto from "crypto";
import { and, eq, sql } from "drizzle-orm";
import type { TDb } from "@/app/db";
import {
  orderItems,
  products,
  siteSettings,
  variants,
  type orderStatusEnum,
} from "@/app/db/schemas";
import type { TShippingZone } from "./order.validations";

export type TOrderStatus = (typeof orderStatusEnum.enumValues)[number];

export const VALID_ORDER_STATUS_TRANSITIONS: Record<
  TOrderStatus,
  readonly TOrderStatus[]
> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export const generateOrderNumber = (): string => {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `ORD-${y}${m}${d}-${rand}`;
};

export const formatOrderMoney = (value: number): string => value.toFixed(2);

export const resolveDeliveryCharge = async (
  executor: Pick<TDb, "select">,
  subtotal: number,
  shippingZone?: TShippingZone,
  cityOrAddress?: string,
): Promise<number> => {
  const [setting] = await executor
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, "shipping_charge"))
    .limit(1);

  if (!setting?.value || typeof setting.value !== "object") {
    return 0;
  }

  const config = setting.value as {
    insideDhaka?: number;
    outsideDhaka?: number;
    freeShippingThreshold?: number | null;
    isFreeShippingEnabled?: boolean;
  };

  if (
    config.isFreeShippingEnabled &&
    typeof config.freeShippingThreshold === "number" &&
    subtotal >= config.freeShippingThreshold
  ) {
    return 0;
  }

  const isInsideDhaka = shippingZone
    ? shippingZone === "inside_dhaka"
    : Boolean(cityOrAddress?.toLowerCase().includes("dhaka"));

  const charge = isInsideDhaka
    ? Number(config.insideDhaka ?? 0)
    : Number(config.outsideDhaka ?? 0);

  return Number.isFinite(charge) && charge >= 0 ? charge : 0;
};

export const restoreOrderStock = async (
  tx: Pick<TDb, "select" | "update">,
  orderId: string,
) => {
  const items = await tx
    .select({
      variantId: orderItems.variantId,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

  for (const item of items) {
    if (!item.variantId) continue;

    const [restoredVariant] = await tx
      .update(variants)
      .set({
        stockQuantity: sql`${variants.stockQuantity} + ${item.quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(variants.id, item.variantId))
      .returning({ productId: variants.productId });

    if (restoredVariant) {
      await tx
        .update(products)
        .set({
          totalSold: sql`GREATEST(0, ${products.totalSold} - ${item.quantity})`,
          updatedAt: new Date(),
        })
        .where(and(eq(products.id, restoredVariant.productId)));
    }
  }
};
