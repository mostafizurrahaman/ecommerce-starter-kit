import { and, count, eq, or } from "drizzle-orm";
import type { Request } from "express";
import { configs } from "@/app/configs";
import { db, type TDb } from "@/app/db";
import { couponUsages, coupons, users } from "@/app/db/schemas";
import {
  BadRequest,
  NotFoundError,
  UnauthorizedError,
} from "@/app/errors";
import { verifyToken } from "@/app/utils";

export const formatCouponMoney = (value: number): string => value.toFixed(2);

export const getPgConstraintCode = (error: unknown): string | undefined => {
  if (!error || typeof error !== "object") return undefined;
  const err = error as { code?: unknown; cause?: { code?: unknown } };
  if (typeof err.code === "string") return err.code;
  if (err.cause && typeof err.cause.code === "string") return err.cause.code;
  return undefined;
};

export const computeCouponLifecycleStatus = (
  coupon: {
    isActive: boolean;
    startsAt: Date | null;
    expiresAt: Date | null;
  },
  now = new Date(),
): "active" | "scheduled" | "expired" | "inactive" => {
  if (!coupon.isActive) return "inactive";
  if (coupon.expiresAt && coupon.expiresAt <= now) return "expired";
  if (coupon.startsAt && coupon.startsAt > now) return "scheduled";
  return "active";
};

export const resolveOptionalAuthUserId = async (
  req: Request,
): Promise<string | undefined> => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return undefined;

  if (!authHeader.startsWith("Bearer ")) {
    throw new UnauthorizedError("Invalid authorization header format.");
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    throw new UnauthorizedError("Authorization token is missing.");
  }

  const decoded = verifyToken(token, configs.jwt.accessToken.secret);
  if (!decoded?.email) {
    throw new UnauthorizedError("Invalid access token.");
  }

  const [user] = await db
    .select({ id: users.id, status: users.status })
    .from(users)
    .where(eq(users.email, decoded.email))
    .limit(1);

  if (!user || user.status !== "active") {
    throw new UnauthorizedError("User account is not active.");
  }

  return user.id;
};

export interface IValidateCouponParams {
  code: string;
  subtotal: number;
  userId?: string | null;
  guestPhone?: string | null;
  executor?: Pick<TDb, "select">;
}

export const validateAndCalculateCouponDiscount = async ({
  code,
  subtotal,
  userId,
  guestPhone,
  executor = db,
}: IValidateCouponParams) => {
  const normalizedCode = code.trim().toUpperCase();

  const [coupon] = await executor
    .select()
    .from(coupons)
    .where(eq(coupons.code, normalizedCode))
    .limit(1);

  if (!coupon) {
    throw new NotFoundError("Coupon not found.");
  }

  if (!coupon.isActive) {
    throw new BadRequest("This coupon is currently inactive.");
  }

  const now = new Date();

  if (coupon.startsAt && now < coupon.startsAt) {
    throw new BadRequest("This coupon is not active yet.");
  }

  if (coupon.expiresAt && now > coupon.expiresAt) {
    throw new BadRequest("This coupon has expired.");
  }

  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw new BadRequest("This coupon has reached its global usage limit.");
  }

  const minOrderAmount = Number(coupon.minOrderAmount);
  if (subtotal < minOrderAmount) {
    throw new BadRequest(
      `Minimum order amount of ${minOrderAmount.toFixed(2)} is required to apply this coupon.`,
    );
  }

  if (coupon.perUserLimit > 0 && (userId || guestPhone)) {
    const identityCondition =
      userId && guestPhone
        ? or(
            eq(couponUsages.userId, userId),
            eq(couponUsages.guestPhone, guestPhone),
          )
        : userId
          ? eq(couponUsages.userId, userId)
          : eq(couponUsages.guestPhone, guestPhone!);

    const [usageStats] = await executor
      .select({ total: count(couponUsages.id) })
      .from(couponUsages)
      .where(and(eq(couponUsages.couponId, coupon.id), identityCondition));

    if (Number(usageStats?.total ?? 0) >= coupon.perUserLimit) {
      throw new BadRequest(
        "You have already reached the usage limit for this coupon.",
      );
    }
  }

  const discountValue = Number(coupon.discountValue);
  const maxDiscountAmount = Number(coupon.maxDiscountAmount);

  let rawDiscount =
    coupon.discountType === "PERCENTAGE"
      ? (subtotal * discountValue) / 100
      : discountValue;

  if (maxDiscountAmount > 0) {
    rawDiscount = Math.min(rawDiscount, maxDiscountAmount);
  }

  const discountAmount = Number(Math.min(rawDiscount, subtotal).toFixed(2));
  const finalAmount = Number(Math.max(0, subtotal - discountAmount).toFixed(2));

  return {
    coupon,
    discountAmount,
    finalAmount,
  };
};
