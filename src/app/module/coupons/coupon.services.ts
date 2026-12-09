import {
  and,
  count,
  eq,
  gt,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/app/db";
import {
  carts,
  couponUsages,
  coupons,
  orders,
  users,
} from "@/app/db/schemas";
import { BadRequest, ConflictError, NotFoundError } from "@/app/errors";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import { removeUndefined } from "@/app/utils/remove-undefined";
import {
  computeCouponLifecycleStatus,
  formatCouponMoney,
  getPgConstraintCode,
  validateAndCalculateCouponDiscount,
} from "./coupon.utils";
import type {
  TCreateCouponPayload,
  TGetAllCouponsQuery,
  TGetCouponUsagesQuery,
  TUpdateCouponPayload,
  TValidateCouponPayload,
} from "./coupon.validations";

// ==========================================
// Coupon Services
// ==========================================

const createCoupon = async (payload: TCreateCouponPayload) => {
  const [duplicate] = await db
    .select({ id: coupons.id })
    .from(coupons)
    .where(eq(coupons.code, payload.code))
    .limit(1);

  if (duplicate) {
    throw new ConflictError("A coupon with this code already exists.");
  }

  const maxDiscountAmount =
    payload.maxDiscountAmount !== undefined
      ? payload.maxDiscountAmount
      : payload.discountValue;

  try {
    const [created] = await db
      .insert(coupons)
      .values({
        code: payload.code,
        discountType: payload.discountType,
        discountValue: formatCouponMoney(payload.discountValue),
        maxDiscountAmount: formatCouponMoney(maxDiscountAmount),
        minOrderAmount: formatCouponMoney(payload.minOrderAmount),
        startsAt: payload.startsAt ?? null,
        expiresAt: payload.expiresAt ?? null,
        usageLimit: payload.usageLimit,
        usedCount: 0,
        perUserLimit: payload.perUserLimit,
        isActive: payload.isActive,
      })
      .returning();

    return {
      ...created!,
      lifecycleStatus: computeCouponLifecycleStatus(created!),
    };
  } catch (error) {
    if (getPgConstraintCode(error) === "23505") {
      throw new ConflictError("A coupon with this code already exists.");
    }
    throw error;
  }
};

const updateCouponById = async (id: string, payload: TUpdateCouponPayload) => {
  const [existing] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.id, id))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Coupon not found.");
  }

  if (payload.code !== undefined && payload.code !== existing.code) {
    const [duplicate] = await db
      .select({ id: coupons.id })
      .from(coupons)
      .where(and(eq(coupons.code, payload.code), ne(coupons.id, existing.id)))
      .limit(1);

    if (duplicate) {
      throw new ConflictError("A coupon with this code already exists.");
    }
  }

  const nextDiscountType = payload.discountType ?? existing.discountType;
  const nextDiscountValue =
    payload.discountValue ?? Number(existing.discountValue);
  const nextMaxDiscountAmount =
    payload.maxDiscountAmount ?? Number(existing.maxDiscountAmount);
  const nextStartsAt =
    payload.startsAt !== undefined ? payload.startsAt : existing.startsAt;
  const nextExpiresAt =
    payload.expiresAt !== undefined ? payload.expiresAt : existing.expiresAt;

  if (nextDiscountType === "PERCENTAGE") {
    if (nextDiscountValue > 100) {
      throw new BadRequest("Percentage discount value cannot exceed 100.");
    }
    if (nextMaxDiscountAmount <= 0) {
      throw new BadRequest(
        "Max discount amount must be greater than 0 for PERCENTAGE coupons.",
      );
    }
  }

  if (nextStartsAt && nextExpiresAt && nextExpiresAt <= nextStartsAt) {
    throw new BadRequest("Expires at must be after starts at.");
  }

  if (
    payload.usageLimit !== undefined &&
    payload.usageLimit > 0 &&
    payload.usageLimit < existing.usedCount
  ) {
    throw new BadRequest(
      `Usage limit cannot be less than already used count (${existing.usedCount}).`,
    );
  }

  const {
    discountValue,
    maxDiscountAmount,
    minOrderAmount,
    ...restPayload
  } = payload;

  const updateSet: Partial<typeof coupons.$inferInsert> = {
    ...removeUndefined(restPayload),
    updatedAt: new Date(),
  };

  if (discountValue !== undefined) {
    updateSet.discountValue = formatCouponMoney(discountValue);
  }
  if (maxDiscountAmount !== undefined) {
    updateSet.maxDiscountAmount = formatCouponMoney(maxDiscountAmount);
  }
  if (minOrderAmount !== undefined) {
    updateSet.minOrderAmount = formatCouponMoney(minOrderAmount);
  }

  try {
    const [updated] = await db
      .update(coupons)
      .set(updateSet)
      .where(eq(coupons.id, existing.id))
      .returning();

    return {
      ...updated!,
      lifecycleStatus: computeCouponLifecycleStatus(updated!),
    };
  } catch (error) {
    if (getPgConstraintCode(error) === "23505") {
      throw new ConflictError("A coupon with this code already exists.");
    }
    throw error;
  }
};

const getAllCoupons = async (query: TGetAllCouponsQuery) => {
  const { lifecycleStatus } = query;
  const now = new Date();

  const qb = new DrizzleQueryBuilder(coupons, query)
    .search([coupons.code])
    .filter({
      discountType: coupons.discountType,
      isActive: coupons.isActive,
    })
    .sort(
      {
        code: coupons.code,
        discountValue: coupons.discountValue,
        minOrderAmount: coupons.minOrderAmount,
        usedCount: coupons.usedCount,
        startsAt: coupons.startsAt,
        expiresAt: coupons.expiresAt,
        isActive: coupons.isActive,
        createdAt: coupons.createdAt,
        updatedAt: coupons.updatedAt,
      },
      coupons.createdAt,
    )
    .paginate(10, 100);

  if (lifecycleStatus === "inactive") {
    qb.addCondition(eq(coupons.isActive, false));
  } else if (lifecycleStatus === "expired") {
    qb.addCondition(
      and(
        eq(coupons.isActive, true),
        isNotNull(coupons.expiresAt),
        lte(coupons.expiresAt, now),
      )!,
    );
  } else if (lifecycleStatus === "scheduled") {
    qb.addCondition(
      and(
        eq(coupons.isActive, true),
        isNotNull(coupons.startsAt),
        gt(coupons.startsAt, now),
        or(isNull(coupons.expiresAt), gt(coupons.expiresAt, now)),
      )!,
    );
  } else if (lifecycleStatus === "active") {
    qb.addCondition(
      and(
        eq(coupons.isActive, true),
        or(isNull(coupons.startsAt), lte(coupons.startsAt, now)),
        or(isNull(coupons.expiresAt), gt(coupons.expiresAt, now)),
      )!,
    );
  }

  const { limit, offset, orderBy, where } = qb.build();

  const [rows, metaInfo] = await Promise.all([
    db
      .select()
      .from(coupons)
      .where(where)
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db.select({ total: count(coupons.id) }).from(coupons).where(where),
  ]);

  const data = rows.map((row) => ({
    ...row,
    lifecycleStatus: computeCouponLifecycleStatus(row, now),
  }));

  const meta = qb.getMeta(Number(metaInfo?.[0]?.total ?? 0));

  return {
    data,
    meta,
  };
};

const getCouponById = async (id: string) => {
  const [[coupon], [usageStats]] = await Promise.all([
    db.select().from(coupons).where(eq(coupons.id, id)).limit(1),
    db
      .select({
        recordedUsagesCount: count(couponUsages.id),
        totalDiscountGiven: sql<string>`coalesce(sum(${couponUsages.discountAmount}), 0)::numeric(12, 2)`,
      })
      .from(couponUsages)
      .where(eq(couponUsages.couponId, id)),
  ]);

  if (!coupon) {
    throw new NotFoundError("Coupon not found.");
  }

  return {
    ...coupon,
    lifecycleStatus: computeCouponLifecycleStatus(coupon),
    recordedUsagesCount: Number(usageStats?.recordedUsagesCount ?? 0),
    totalDiscountGiven: usageStats?.totalDiscountGiven ?? "0.00",
  };
};

const getCouponUsages = async (
  couponId: string,
  query: TGetCouponUsagesQuery,
) => {
  const [coupon] = await db
    .select({ id: coupons.id })
    .from(coupons)
    .where(eq(coupons.id, couponId))
    .limit(1);

  if (!coupon) {
    throw new NotFoundError("Coupon not found.");
  }

  const qb = new DrizzleQueryBuilder(couponUsages, query)
    .addCondition(eq(couponUsages.couponId, couponId))
    .sort(
      {
        usedAt: couponUsages.usedAt,
        discountAmount: couponUsages.discountAmount,
      },
      couponUsages.usedAt,
    )
    .paginate(20, 100);

  const { limit, offset, orderBy, where } = qb.build();

  const [rows, metaInfo] = await Promise.all([
    db
      .select({
        id: couponUsages.id,
        couponId: couponUsages.couponId,
        guestPhone: couponUsages.guestPhone,
        discountAmount: couponUsages.discountAmount,
        usedAt: couponUsages.usedAt,
        user: {
          id: users.id,
          name: users.name,
          email: users.email,
        },
        order: {
          id: orders.id,
          orderNumber: orders.orderNumber,
          totalAmount: orders.totalAmount,
          orderStatus: orders.orderStatus,
        },
      })
      .from(couponUsages)
      .leftJoin(users, eq(users.id, couponUsages.userId))
      .innerJoin(orders, eq(orders.id, couponUsages.orderId))
      .where(where)
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db
      .select({ total: count(couponUsages.id) })
      .from(couponUsages)
      .where(where),
  ]);

  const data = rows.map((row) => ({
    ...row,
    user: row.user?.id ? row.user : null,
  }));

  const meta = qb.getMeta(Number(metaInfo?.[0]?.total ?? 0));

  return {
    data,
    meta,
  };
};

const updateCouponStatusById = async (id: string, isActive: boolean) => {
  const [coupon] = await db
    .select()
    .from(coupons)
    .where(eq(coupons.id, id))
    .limit(1);

  if (!coupon) {
    throw new NotFoundError("Coupon not found.");
  }

  if (coupon.isActive === isActive) {
    throw new BadRequest(
      `Coupon is already ${isActive ? "active" : "inactive"}.`,
    );
  }

  if (isActive && coupon.expiresAt && coupon.expiresAt <= new Date()) {
    throw new BadRequest(
      "Cannot activate an expired coupon. Update expiresAt first.",
    );
  }

  const [updated] = await db
    .update(coupons)
    .set({
      isActive,
      updatedAt: new Date(),
    })
    .where(eq(coupons.id, coupon.id))
    .returning();

  return {
    ...updated!,
    lifecycleStatus: computeCouponLifecycleStatus(updated!),
  };
};

const deleteCouponById = async (id: string) => {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(coupons)
      .where(eq(coupons.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundError("Coupon not found.");
    }

    if (existing.usedCount > 0) {
      throw new BadRequest(
        "Cannot delete a coupon that has already been used. Deactivate it instead.",
      );
    }

    const [[usageRef], [orderRef]] = await Promise.all([
      tx
        .select({ id: couponUsages.id })
        .from(couponUsages)
        .where(eq(couponUsages.couponId, existing.id))
        .limit(1),
      tx
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.couponId, existing.id))
        .limit(1),
    ]);

    if (usageRef || orderRef) {
      throw new BadRequest(
        "Cannot delete a coupon referenced by orders or usage records. Deactivate it instead.",
      );
    }

    // Reset any carts currently holding this unused coupon
    await tx
      .update(carts)
      .set({
        couponId: null,
        discountAmount: "0.00",
        updatedAt: new Date(),
      })
      .where(eq(carts.couponId, existing.id));

    const [deleted] = await tx
      .delete(coupons)
      .where(eq(coupons.id, existing.id))
      .returning();

    return deleted ?? existing;
  });
};

const validateCoupon = async (
  payload: TValidateCouponPayload,
  userId?: string,
) => {
  const { coupon, discountAmount, finalAmount } =
    await validateAndCalculateCouponDiscount({
      code: payload.code,
      subtotal: payload.subtotal,
      userId,
      guestPhone: payload.guestPhone,
    });

  return {
    coupon: {
      id: coupon.id,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      maxDiscountAmount: coupon.maxDiscountAmount,
      minOrderAmount: coupon.minOrderAmount,
    },
    subtotal: Number(payload.subtotal.toFixed(2)),
    discountAmount,
    finalAmount,
  };
};

const getCouponStats = async () => {
  const now = new Date();
  const [couponSummary, usageSummary] = await Promise.all([
    db
      .select({
        totalCoupons: sql<number>`count(*)::int`,
        activeCoupons: sql<number>`count(*) filter (where ${coupons.isActive} = true and (${coupons.startsAt} is null or ${coupons.startsAt} <= ${now}) and (${coupons.expiresAt} is null or ${coupons.expiresAt} > ${now}))::int`,
        scheduledCoupons: sql<number>`count(*) filter (where ${coupons.isActive} = true and ${coupons.startsAt} > ${now})::int`,
        expiredCoupons: sql<number>`count(*) filter (where ${coupons.isActive} = true and ${coupons.expiresAt} <= ${now})::int`,
        inactiveCoupons: sql<number>`count(*) filter (where ${coupons.isActive} = false)::int`,
        totalRedemptions: sql<number>`coalesce(sum(${coupons.usedCount}), 0)::int`,
      })
      .from(coupons),
    db
      .select({
        totalDiscountGiven: sql<string>`coalesce(sum(${couponUsages.discountAmount}), 0)::numeric(12,2)::text`,
      })
      .from(couponUsages),
  ]);

  return {
    ...couponSummary[0]!,
    ...usageSummary[0]!,
  };
};

export const couponServices = {
  createCoupon,
  updateCouponById,
  getAllCoupons,
  getCouponById,
  getCouponUsages,
  updateCouponStatusById,
  deleteCouponById,
  validateCoupon,
  getCouponStats,
};
