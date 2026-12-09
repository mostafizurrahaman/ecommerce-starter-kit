import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "@/app/db";
import { users, type TUserRole } from "@/app/db/schemas";
import {
  BadRequest,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/app/errors";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import { removeUndefined } from "@/app/utils/remove-undefined";
import type {
  TDeactivateMyAccountPayload,
  TGetAllUsersQuery,
  TUpdateMyProfilePayload,
  TUpdateUserRolePayload,
  TUpdateUserStatusPayload,
} from "./user.validations";

const safeUserColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  phone: users.phone,
  profileImage: users.profileImage,
  role: users.role,
  status: users.status,
  isOtpVerified: users.isOtpVerified,
  isTwoFactorEnabled: users.isTwoFactorEnabled,
  blockedReason: users.blockedReason,
  deletionReason: users.deletionReason,
  passwordChangedAt: users.passwordChangedAt,
  verifiedAt: users.verifiedAt,
  blockedAt: users.blockedAt,
  lastLogin: users.lastLogin,
  lastActivity: users.lastActivity,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

const getMyProfile = async (userId: string) => {
  const [user] = await db
    .select(safeUserColumns)
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) {
    throw new NotFoundError("User not found.");
  }

  return user;
};

const updateMyProfile = async (
  userId: string,
  payload: TUpdateMyProfilePayload,
) => {
  const [existing] = await db
    .select({ id: users.id, phone: users.phone })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("User not found.");
  }

  if (payload.phone && payload.phone !== existing.phone) {
    const [phoneOwner] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.phone, payload.phone), ne(users.id, userId)))
      .limit(1);

    if (phoneOwner) {
      throw new ConflictError("This phone number is already in use.");
    }
  }

  const updateData = removeUndefined({
    name: payload.name,
    phone: payload.phone,
    isTwoFactorEnabled: payload.isTwoFactorEnabled,
    updatedAt: new Date(),
  });

  const [updated] = await db
    .update(users)
    .set(updateData)
    .where(eq(users.id, userId))
    .returning(safeUserColumns);

  return updated!;
};

const deactivateMyAccount = async (
  userId: string,
  payload: TDeactivateMyAccountPayload,
) => {
  const [existing] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("User not found.");
  }

  if (existing.role === "super_admin") {
    throw new ForbiddenError("Super admin accounts cannot be self-deactivated.");
  }

  const [updated] = await db
    .update(users)
    .set({
      status: "deactivated",
      deletionReason: payload?.deletionReason ?? null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning(safeUserColumns);

  return updated!;
};

const getAllUsers = async (query: TGetAllUsersQuery) => {
  const qb = new DrizzleQueryBuilder(users, query)
    .search([users.name, users.email, users.phone])
    .filter({
      role: users.role,
      status: users.status,
      isOtpVerified: users.isOtpVerified,
    })
    .sort({
      name: users.name,
      email: users.email,
      role: users.role,
      status: users.status,
      lastLogin: users.lastLogin,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .paginate();

  const where = qb.getWhere();

  const [data, total] = await Promise.all([
    db
      .select(safeUserColumns)
      .from(users)
      .where(where)
      .orderBy(...qb.getOrderBy())
      .limit(qb.getPagination().limit)
      .offset(qb.getPagination().offset),
    db.$count(users, where),
  ]);

  return {
    data,
    meta: qb.getMeta(total),
  };
};

const getUserById = async (id: string) => {
  const [user] = await db
    .select(safeUserColumns)
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!user) {
    throw new NotFoundError("User not found.");
  }

  return user;
};

const updateUserStatus = async (
  targetUserId: string,
  actor: { id: string; role: TUserRole },
  payload: TUpdateUserStatusPayload,
) => {
  if (targetUserId === actor.id) {
    throw new BadRequest("You cannot change your own account status.");
  }

  const [target] = await db
    .select({ id: users.id, role: users.role, status: users.status })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);

  if (!target) {
    throw new NotFoundError("User not found.");
  }

  if (
    (target.role === "admin" || target.role === "super_admin") &&
    actor.role !== "super_admin"
  ) {
    throw new ForbiddenError(
      "Only a super admin can change the status of an admin account.",
    );
  }

  const now = new Date();
  const updatePayload: Partial<typeof users.$inferInsert> = {
    status: payload.status,
    updatedAt: now,
  };

  if (payload.status === "blocked") {
    updatePayload.blockedReason = payload.blockedReason ?? null;
    updatePayload.blockedAt = now;
  } else if (payload.status === "deactivated") {
    updatePayload.deletionReason = payload.deletionReason ?? null;
    updatePayload.blockedReason = null;
    updatePayload.blockedAt = null;
  } else {
    updatePayload.blockedReason = null;
    updatePayload.blockedAt = null;
    updatePayload.deletionReason = null;
  }

  const [updated] = await db
    .update(users)
    .set(updatePayload)
    .where(eq(users.id, targetUserId))
    .returning(safeUserColumns);

  return updated!;
};

const updateUserRole = async (
  targetUserId: string,
  actorId: string,
  payload: TUpdateUserRolePayload,
) => {
  if (targetUserId === actorId) {
    throw new BadRequest("You cannot change your own role.");
  }

  const [target] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, targetUserId))
    .limit(1);

  if (!target) {
    throw new NotFoundError("User not found.");
  }

  const [updated] = await db
    .update(users)
    .set({
      role: payload.role,
      updatedAt: new Date(),
    })
    .where(eq(users.id, targetUserId))
    .returning(safeUserColumns);

  return updated!;
};

const getUserStats = async () => {
  const [summary] = await db
    .select({
      totalUsers: sql<number>`count(*)::int`,
      activeUsers: sql<number>`count(*) filter (where ${users.status} = 'active')::int`,
      pendingUsers: sql<number>`count(*) filter (where ${users.status} = 'pending')::int`,
      blockedUsers: sql<number>`count(*) filter (where ${users.status} = 'blocked')::int`,
      deactivatedUsers: sql<number>`count(*) filter (where ${users.status} = 'deactivated')::int`,
      verifiedUsers: sql<number>`count(*) filter (where ${users.isOtpVerified} = true)::int`,
      customers: sql<number>`count(*) filter (where ${users.role} = 'user')::int`,
      moderators: sql<number>`count(*) filter (where ${users.role} = 'moderator')::int`,
      admins: sql<number>`count(*) filter (where ${users.role} = 'admin')::int`,
      superAdmins: sql<number>`count(*) filter (where ${users.role} = 'super_admin')::int`,
    })
    .from(users);

  return summary!;
};

export const userServices = {
  getMyProfile,
  updateMyProfile,
  deactivateMyAccount,
  getAllUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
  getUserStats,
};
