import { and, asc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, type TDb } from "@/app/db";

type TTransaction = Parameters<Parameters<TDb["transaction"]>[0]>[0];
import {
  addresses,
  cart_items,
  carts,
  categories,
  couponUsages,
  coupons,
  orderItems,
  orderStatusHistory,
  orders,
  products,
  users,
  variants,
  type paymentMethodEnum,
  type paymentStatusEnum,
} from "@/app/db/schemas";
import {
  BadRequest,
  ForbiddenError,
  NotFoundError,
} from "@/app/errors";
import {
  validateAndCalculateCouponDiscount,
} from "@/app/module/coupons/coupon.utils";
import { attachAttributesToVariants } from "@/app/module/products/product.utils";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import {
  formatOrderMoney,
  generateOrderNumber,
  resolveDeliveryCharge,
  restoreOrderStock,
  VALID_ORDER_STATUS_TRANSITIONS,
  type TOrderStatus,
} from "./order.utils";
import type {
  TCreateAdminOrderPayload,
  TCreateOrderPayload,
  TGetAllOrdersAdminQuery,
  TGetMyOrdersQuery,
  TShippingZone,
  TUpdateOrderStatusPayload,
  TUpdatePaymentStatusPayload,
} from "./order.validations";

export interface IOrderActor {
  userId?: string;
  sessionToken?: string;
}

interface IResolveCustomerParams {
  userId?: string;
  addressId?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string;
}

const resolveCustomerAndShipping = async (
  tx: Pick<TDb, "select">,
  params: IResolveCustomerParams,
) => {
  let customerName = params.customerName?.trim();
  let customerEmail = params.customerEmail?.trim();
  let customerPhone = params.customerPhone?.trim();
  let shippingAddress = params.shippingAddress?.trim();
  let resolvedAddressId: string | null = null;
  let resolvedCityForZone: string | undefined;

  if (params.userId) {
    const [user] = await tx
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        phone: users.phone,
      })
      .from(users)
      .where(eq(users.id, params.userId))
      .limit(1);

    if (!user) {
      throw new NotFoundError("Customer user not found.");
    }

    customerName = customerName || user.name;
    customerEmail = customerEmail || user.email;
    customerPhone = customerPhone || user.phone;

    if (params.addressId) {
      const [address] = await tx
        .select()
        .from(addresses)
        .where(
          and(
            eq(addresses.id, params.addressId),
            eq(addresses.userId, params.userId),
          ),
        )
        .limit(1);

      if (!address) {
        throw new NotFoundError("Selected shipping address not found.");
      }

      resolvedAddressId = address.id;
      resolvedCityForZone = address.city;
      customerPhone = customerPhone || address.phoneNumber || undefined;

      if (!shippingAddress) {
        shippingAddress = [
          address.addressLine1,
          address.addressLine2,
          address.city,
          address.state,
          address.postalCode,
          address.country,
        ]
          .filter(Boolean)
          .join(", ");
      }
    }
  } else if (params.addressId) {
    throw new BadRequest("Address ID requires a valid customer userId.");
  }

  if (!customerName) {
    throw new BadRequest("Customer name is required.");
  }
  if (!customerPhone) {
    throw new BadRequest("Customer phone number is required.");
  }
  if (!shippingAddress) {
    throw new BadRequest("Shipping address is required.");
  }

  return {
    userId: params.userId ?? null,
    addressId: resolvedAddressId,
    customerName,
    customerEmail: customerEmail ?? null,
    customerPhone,
    shippingAddress,
    resolvedCityForZone,
  };
};

const mergeRequestedItems = (
  items: Array<{ variantId: string; quantity: number }>,
) => {
  const qtyMap = new Map<string, number>();
  for (const item of items) {
    qtyMap.set(item.variantId, (qtyMap.get(item.variantId) ?? 0) + item.quantity);
  }
  return Array.from(qtyMap.entries()).map(([variantId, quantity]) => ({
    variantId,
    quantity,
  }));
};

interface IPlaceOrderInTxParams {
  customer: Awaited<ReturnType<typeof resolveCustomerAndShipping>>;
  items: Array<{ variantId: string; quantity: number }>;
  couponCode?: string;
  shippingZone?: TShippingZone;
  deliveryChargeOverride?: number;
  paymentMethod: (typeof paymentMethodEnum.enumValues)[number];
  paymentStatus?: (typeof paymentStatusEnum.enumValues)[number];
  orderStatus?: "pending" | "confirmed" | "processing";
  manualTrxId?: string;
  manualSenderNumber?: string;
  customerNote?: string;
}

const placeOrderInTransaction = async (
  tx: TTransaction,
  params: IPlaceOrderInTxParams,
) => {
  const requestedItems = mergeRequestedItems(params.items);
  const variantIds = requestedItems.map((i) => i.variantId);

  const variantDetails = await tx
    .select({
      id: variants.id,
      sku: variants.sku,
      price: variants.price,
      stockQuantity: variants.stockQuantity,
      isActive: variants.isActive,
      productId: products.id,
      productTitle: products.title,
      productStatus: products.status,
      categoryStatus: categories.status,
    })
    .from(variants)
    .innerJoin(products, eq(products.id, variants.productId))
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(inArray(variants.id, variantIds));

  const variantMap = new Map(variantDetails.map((v) => [v.id, v]));
  const variantsWithAttrs = await attachAttributesToVariants(
    variantDetails.map((v) => ({ id: v.id })),
  );
  const attrMap = new Map(
    variantsWithAttrs.map((v) => [
      v.id,
      v.attributeValues.map((av) => ({
        attribute: av.attribute?.name ?? "",
        value: av.value,
      })),
    ]),
  );

  let subtotal = 0;
  const itemsToInsert: Array<{
    variantId: string;
    productTitle: string;
    variantSku: string;
    attributeSummary: Array<{ attribute: string; value: string }>;
    unitPrice: string;
    quantity: number;
    lineTotal: string;
  }> = [];

  for (const reqItem of requestedItems) {
    const detail = variantMap.get(reqItem.variantId);
    if (!detail) {
      throw new NotFoundError(`Product variant ${reqItem.variantId} not found.`);
    }

    if (
      !detail.isActive ||
      detail.productStatus !== "active" ||
      detail.categoryStatus !== "active"
    ) {
      throw new BadRequest(
        `"${detail.productTitle}" (${detail.sku}) is currently unavailable for purchase.`,
      );
    }

    const [decremented] = await tx
      .update(variants)
      .set({
        stockQuantity: sql`${variants.stockQuantity} - ${reqItem.quantity}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(variants.id, reqItem.variantId),
          gte(variants.stockQuantity, reqItem.quantity),
        ),
      )
      .returning({ id: variants.id });

    if (!decremented) {
      throw new BadRequest(
        `Insufficient stock for "${detail.productTitle}" (${detail.sku}).`,
      );
    }

    await tx
      .update(products)
      .set({
        totalSold: sql`${products.totalSold} + ${reqItem.quantity}`,
        updatedAt: new Date(),
      })
      .where(eq(products.id, detail.productId));

    const unitPriceNum = Number(detail.price);
    const lineTotalNum = unitPriceNum * reqItem.quantity;
    subtotal += lineTotalNum;

    itemsToInsert.push({
      variantId: detail.id,
      productTitle: detail.productTitle,
      variantSku: detail.sku,
      attributeSummary: attrMap.get(detail.id) ?? [],
      unitPrice: formatOrderMoney(unitPriceNum),
      quantity: reqItem.quantity,
      lineTotal: formatOrderMoney(lineTotalNum),
    });
  }

  let appliedCouponId: string | null = null;
  let discountAmount = 0;

  if (params.couponCode) {
    const couponResult = await validateAndCalculateCouponDiscount({
      code: params.couponCode,
      subtotal,
      userId: params.customer.userId,
      guestPhone: params.customer.userId ? null : params.customer.customerPhone,
      executor: tx,
    });

    const [incrementedCoupon] = await tx
      .update(coupons)
      .set({
        usedCount: sql`${coupons.usedCount} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(coupons.id, couponResult.coupon.id),
          or(
            isNull(coupons.usageLimit),
            lt(coupons.usedCount, coupons.usageLimit),
          ),
        ),
      )
      .returning({ id: coupons.id });

    if (!incrementedCoupon) {
      throw new BadRequest("This coupon has reached its usage limit.");
    }

    appliedCouponId = couponResult.coupon.id;
    discountAmount = couponResult.discountAmount;
  }

  const deliveryCharge =
    params.deliveryChargeOverride !== undefined
      ? params.deliveryChargeOverride
      : await resolveDeliveryCharge(
          tx,
          subtotal,
          // A saved address is server-verified: derive the zone from its stored city and
          // ignore the client-sent zone. Guest orders can only rely on the submitted zone.
          params.customer.resolvedCityForZone
            ? undefined
            : params.shippingZone,
          params.customer.resolvedCityForZone ?? params.customer.shippingAddress,
        );

  const totalAmount = Math.max(0, subtotal - discountAmount + deliveryCharge);
  const resolvedPaymentStatus =
    params.paymentStatus ??
    (params.paymentMethod === "cod" ? "unpaid" : "pending_verification");

  const [createdOrder] = await tx
    .insert(orders)
    .values({
      orderNumber: generateOrderNumber(),
      userId: params.customer.userId,
      couponId: appliedCouponId,
      addressId: params.customer.addressId,
      customerName: params.customer.customerName,
      customerEmail: params.customer.customerEmail,
      customerPhone: params.customer.customerPhone,
      shippingAddress: params.customer.shippingAddress,
      subtotal: formatOrderMoney(subtotal),
      discountAmount: formatOrderMoney(discountAmount),
      deliveryCharge: formatOrderMoney(deliveryCharge),
      totalAmount: formatOrderMoney(totalAmount),
      orderStatus: params.orderStatus ?? "pending",
      paymentMethod: params.paymentMethod,
      paymentStatus: resolvedPaymentStatus,
      manualTrxId: params.manualTrxId ?? null,
      manualSenderNumber: params.manualSenderNumber ?? null,
      customerNote: params.customerNote ?? null,
      paidAt: resolvedPaymentStatus === "paid" ? new Date() : null,
    })
    .returning();

  await tx.insert(orderStatusHistory).values({
    orderId: createdOrder!.id,
    fromStatus: null,
    toStatus: createdOrder!.orderStatus,
    note: "Order placed",
    changedBy: params.customer.userId,
  });

  const createdItems = await tx
    .insert(orderItems)
    .values(
      itemsToInsert.map((item) => ({
        orderId: createdOrder!.id,
        ...item,
      })),
    )
    .returning();

  if (appliedCouponId) {
    await tx.insert(couponUsages).values({
      couponId: appliedCouponId,
      userId: params.customer.userId,
      guestPhone: params.customer.userId ? null : params.customer.customerPhone,
      orderId: createdOrder!.id,
      discountAmount: formatOrderMoney(discountAmount),
    });
  }

  return {
    ...createdOrder!,
    items: createdItems,
  };
};

const createOrder = async (
  actor: IOrderActor,
  payload: TCreateOrderPayload,
) => {
  return db.transaction(async (tx) => {
    const customer = await resolveCustomerAndShipping(tx, {
      userId: actor.userId,
      addressId: payload.addressId,
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      customerPhone: payload.customerPhone,
      shippingAddress: payload.shippingAddress,
    });

    let cartIdToClear: string | null = null;
    let cartCouponId: string | null = null;
    let requestedItems: Array<{ variantId: string; quantity: number }> = [];

    if (payload.items && payload.items.length > 0) {
      requestedItems = payload.items;
    } else {
      const [activeCart] = actor.userId
        ? await tx
            .select()
            .from(carts)
            .where(eq(carts.userId, actor.userId))
            .limit(1)
        : actor.sessionToken
          ? await tx
              .select()
              .from(carts)
              .where(
                and(
                  eq(carts.sessionToken, actor.sessionToken),
                  isNull(carts.userId),
                ),
              )
              .limit(1)
          : [];

      if (!activeCart) {
        throw new BadRequest("Your cart is empty.");
      }

      const cartRows = await tx
        .select({
          variantId: cart_items.variantId,
          quantity: cart_items.quantity,
        })
        .from(cart_items)
        .where(eq(cart_items.cartId, activeCart.id));

      if (cartRows.length === 0) {
        throw new BadRequest("Your cart is empty.");
      }

      requestedItems = cartRows;
      cartIdToClear = activeCart.id;
      cartCouponId = activeCart.couponId;
    }

    let resolvedCouponCode = payload.couponCode;
    if (!resolvedCouponCode && cartCouponId) {
      const [cartCoupon] = await tx
        .select({ code: coupons.code })
        .from(coupons)
        .where(eq(coupons.id, cartCouponId))
        .limit(1);
      resolvedCouponCode = cartCoupon?.code;
    }

    const orderResult = await placeOrderInTransaction(tx, {
      customer,
      items: requestedItems,
      couponCode: resolvedCouponCode,
      shippingZone: payload.shippingZone,
      paymentMethod: payload.paymentMethod,
      manualTrxId: payload.manualTrxId,
      manualSenderNumber: payload.manualSenderNumber,
      customerNote: payload.customerNote,
    });

    if (cartIdToClear) {
      await tx.delete(cart_items).where(eq(cart_items.cartId, cartIdToClear));
      await tx
        .update(carts)
        .set({
          couponId: null,
          discountAmount: "0.00",
          updatedAt: new Date(),
        })
        .where(eq(carts.id, cartIdToClear));
    }

    return orderResult;
  });
};

const createAdminOrder = async (payload: TCreateAdminOrderPayload) => {
  return db.transaction(async (tx) => {
    const customer = await resolveCustomerAndShipping(tx, {
      userId: payload.userId,
      addressId: payload.addressId,
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      customerPhone: payload.customerPhone,
      shippingAddress: payload.shippingAddress,
    });

    return placeOrderInTransaction(tx, {
      customer,
      items: payload.items,
      couponCode: payload.couponCode,
      shippingZone: payload.shippingZone,
      deliveryChargeOverride: payload.deliveryCharge,
      paymentMethod: payload.paymentMethod,
      paymentStatus: payload.paymentStatus,
      orderStatus: payload.orderStatus,
      manualTrxId: payload.manualTrxId,
      manualSenderNumber: payload.manualSenderNumber,
      customerNote: payload.customerNote,
    });
  });
};

const getStatusHistory = (orderId: string) =>
  db
    .select({
      id: orderStatusHistory.id,
      fromStatus: orderStatusHistory.fromStatus,
      toStatus: orderStatusHistory.toStatus,
      note: orderStatusHistory.note,
      createdAt: orderStatusHistory.createdAt,
    })
    .from(orderStatusHistory)
    .where(eq(orderStatusHistory.orderId, orderId))
    .orderBy(asc(orderStatusHistory.createdAt));

const getMyOrders = async (userId: string, query: TGetMyOrdersQuery) => {
  const qb = new DrizzleQueryBuilder(orders, query)
    .search([orders.orderNumber])
    .filter({
      orderStatus: orders.orderStatus,
      paymentStatus: orders.paymentStatus,
    })
    .sort({
      orderNumber: orders.orderNumber,
      subtotal: orders.subtotal,
      discountAmount: orders.discountAmount,
      deliveryCharge: orders.deliveryCharge,
      totalAmount: orders.totalAmount,
      orderStatus: orders.orderStatus,
      paymentStatus: orders.paymentStatus,
      paymentMethod: orders.paymentMethod,
      paidAt: orders.paidAt,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    })
    .paginate();

  const where = qb.getWhere([eq(orders.userId, userId)]);

  const [data, total] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(where)
      .orderBy(...qb.getOrderBy())
      .limit(qb.getPagination().limit)
      .offset(qb.getPagination().offset),
    db.$count(orders, where),
  ]);

  return {
    data,
    meta: qb.getMeta(total),
  };
};

const getMyOrderById = async (orderId: string, userId: string) => {
  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1);

  if (!order) {
    throw new NotFoundError("Order not found.");
  }

  const [items, statusHistory] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    getStatusHistory(order.id),
  ]);

  return {
    ...order,
    items,
    statusHistory,
  };
};

const trackOrderByNumber = async (orderNumber: string, phone: string) => {
  const [order] = await db
    .select()
    .from(orders)
    .where(
      and(
        eq(orders.orderNumber, orderNumber.trim()),
        eq(orders.customerPhone, phone.trim()),
      ),
    )
    .limit(1);

  if (!order) {
    throw new NotFoundError("Order not found with the provided order number and phone.");
  }

  const [items, statusHistory] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    getStatusHistory(order.id),
  ]);

  return {
    ...order,
    items,
    statusHistory,
  };
};

const cancelMyOrder = async (orderId: string, userId: string) => {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Order not found.");
    }

    if (existing.orderStatus !== "pending") {
      throw new BadRequest(
        `Order cannot be cancelled once it is "${existing.orderStatus}".`,
      );
    }

    const [updated] = await tx
      .update(orders)
      .set({
        orderStatus: "cancelled",
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    await tx.insert(orderStatusHistory).values({
      orderId,
      fromStatus: existing.orderStatus,
      toStatus: "cancelled",
      note: "Cancelled by customer",
      changedBy: userId,
    });

    await restoreOrderStock(tx, orderId);

    return updated!;
  });
};

const getAllOrdersAdmin = async (query: TGetAllOrdersAdminQuery) => {
  const qb = new DrizzleQueryBuilder(orders, query)
    .search([
      orders.orderNumber,
      orders.customerName,
      orders.customerEmail,
      orders.customerPhone,
      orders.manualTrxId,
    ])
    .filter({
      userId: orders.userId,
      orderStatus: orders.orderStatus,
      paymentStatus: orders.paymentStatus,
      paymentMethod: orders.paymentMethod,
    })
    .sort({
      orderNumber: orders.orderNumber,
      subtotal: orders.subtotal,
      discountAmount: orders.discountAmount,
      deliveryCharge: orders.deliveryCharge,
      totalAmount: orders.totalAmount,
      orderStatus: orders.orderStatus,
      paymentStatus: orders.paymentStatus,
      paymentMethod: orders.paymentMethod,
      paidAt: orders.paidAt,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt,
    })
    .paginate();

  const where = qb.getWhere();

  const [data, total] = await Promise.all([
    db
      .select()
      .from(orders)
      .where(where)
      .orderBy(...qb.getOrderBy())
      .limit(qb.getPagination().limit)
      .offset(qb.getPagination().offset),
    db.$count(orders, where),
  ]);

  return {
    data,
    meta: qb.getMeta(total),
  };
};

const getOrderByIdAdmin = async (orderId: string) => {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) {
    throw new NotFoundError("Order not found.");
  }

  const [items, statusHistory, couponRow] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
    getStatusHistory(order.id),
    order.couponId
      ? db
          .select({
            id: coupons.id,
            code: coupons.code,
            discountType: coupons.discountType,
            discountValue: coupons.discountValue,
          })
          .from(coupons)
          .where(eq(coupons.id, order.couponId))
          .limit(1)
      : Promise.resolve([]),
  ]);

  return {
    ...order,
    items,
    statusHistory,
    coupon: couponRow[0] ?? null,
  };
};

const updateOrderStatus = async (
  orderId: string,
  payload: TUpdateOrderStatusPayload,
  actorId: string | null = null,
) => {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Order not found.");
    }

    if (existing.orderStatus === payload.orderStatus) {
      return existing;
    }

    const allowedNext =
      VALID_ORDER_STATUS_TRANSITIONS[existing.orderStatus as TOrderStatus] ?? [];

    if (!allowedNext.includes(payload.orderStatus)) {
      throw new BadRequest(
        `Cannot transition order status from "${existing.orderStatus}" to "${payload.orderStatus}".`,
      );
    }

    const [updated] = await tx
      .update(orders)
      .set({
        orderStatus: payload.orderStatus,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    await tx.insert(orderStatusHistory).values({
      orderId,
      fromStatus: existing.orderStatus,
      toStatus: payload.orderStatus,
      note: payload.note ?? null,
      changedBy: actorId,
    });

    if (
      payload.orderStatus === "cancelled" ||
      payload.orderStatus === "returned"
    ) {
      await restoreOrderStock(tx, orderId);
    }

    return updated!;
  });
};

const updatePaymentStatus = async (
  orderId: string,
  payload: TUpdatePaymentStatusPayload,
) => {
  const [existing] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Order not found.");
  }

  if (existing.orderStatus === "cancelled" && payload.paymentStatus === "paid") {
    throw new ForbiddenError("Cannot mark a cancelled order as paid.");
  }

  const [updated] = await db
    .update(orders)
    .set({
      paymentStatus: payload.paymentStatus,
      paidAt: payload.paymentStatus === "paid" ? new Date() : existing.paidAt,
      updatedAt: new Date(),
    })
    .where(eq(orders.id, orderId))
    .returning();

  return updated!;
};

const getOrderStats = async () => {
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);

  const [summary] = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      pendingOrders: sql<number>`count(*) filter (where ${orders.orderStatus} = 'pending')::int`,
      confirmedOrders: sql<number>`count(*) filter (where ${orders.orderStatus} = 'confirmed')::int`,
      processingOrders: sql<number>`count(*) filter (where ${orders.orderStatus} = 'processing')::int`,
      shippedOrders: sql<number>`count(*) filter (where ${orders.orderStatus} = 'shipped')::int`,
      deliveredOrders: sql<number>`count(*) filter (where ${orders.orderStatus} = 'delivered')::int`,
      cancelledOrders: sql<number>`count(*) filter (where ${orders.orderStatus} = 'cancelled')::int`,
      returnedOrders: sql<number>`count(*) filter (where ${orders.orderStatus} = 'returned')::int`,
      unpaidOrders: sql<number>`count(*) filter (where ${orders.paymentStatus} = 'unpaid')::int`,
      pendingVerificationOrders: sql<number>`count(*) filter (where ${orders.paymentStatus} = 'pending_verification')::int`,
      paidOrders: sql<number>`count(*) filter (where ${orders.paymentStatus} = 'paid')::int`,
      failedPayments: sql<number>`count(*) filter (where ${orders.paymentStatus} = 'failed')::int`,
      refundedOrders: sql<number>`count(*) filter (where ${orders.paymentStatus} = 'refunded')::int`,
      totalRevenue: sql<string>`coalesce(sum(${orders.totalAmount}) filter (where ${orders.orderStatus} not in ('cancelled', 'returned')), 0)::numeric(12,2)::text`,
      paidRevenue: sql<string>`coalesce(sum(${orders.totalAmount}) filter (where ${orders.paymentStatus} = 'paid'), 0)::numeric(12,2)::text`,
      todayOrders: sql<number>`count(*) filter (where ${orders.createdAt} >= ${startOfToday})::int`,
      todayRevenue: sql<string>`coalesce(sum(${orders.totalAmount}) filter (where ${orders.createdAt} >= ${startOfToday} and ${orders.orderStatus} not in ('cancelled', 'returned')), 0)::numeric(12,2)::text`,
    })
    .from(orders);

  return summary!;
};

export const orderServices = {
  createOrder,
  createAdminOrder,
  getMyOrders,
  getMyOrderById,
  trackOrderByNumber,
  cancelMyOrder,
  getAllOrdersAdmin,
  getOrderByIdAdmin,
  updateOrderStatus,
  updatePaymentStatus,
  getOrderStats,
};
