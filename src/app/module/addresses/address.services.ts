import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/app/db";
import { addresses, users } from "@/app/db/schemas";
import {
  BadRequest,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/app/errors";
import { DrizzleQueryBuilder } from "@/app/utils/drizzle-builder";
import { removeUndefined } from "@/app/utils/remove-undefined";
import type {
  TCreateAddressPayload,
  TGetAllAddressesAdminQuery,
  TGetMyAddressesQuery,
  TUpdateAddressPayload,
} from "./address.validations";

const MAX_ADDRESSES_PER_USER = 20;

const createAddress = async (
  userId: string,
  payload: TCreateAddressPayload,
) => {
  const [addressStats] = await db
    .select({ total: count(addresses.id) })
    .from(addresses)
    .where(eq(addresses.userId, userId));

  if (Number(addressStats?.total ?? 0) >= MAX_ADDRESSES_PER_USER) {
    throw new BadRequest(
      `You cannot save more than ${MAX_ADDRESSES_PER_USER} addresses.`,
    );
  }

  const [duplicate] = await db
    .select({ id: addresses.id })
    .from(addresses)
    .where(
      and(
        eq(addresses.userId, userId),
        eq(addresses.phoneNumber, payload.phoneNumber),
        eq(addresses.postalCode, payload.postalCode),
        sql`lower(${addresses.addressLine1}) = lower(${payload.addressLine1})`,
        sql`lower(${addresses.city}) = lower(${payload.city})`,
        sql`lower(${addresses.state}) = lower(${payload.state})`,
      ),
    )
    .limit(1);

  if (duplicate) {
    throw new ConflictError("This address already exists in your address book.");
  }

  const [created] = await db
    .insert(addresses)
    .values({
      userId,
      phoneNumber: payload.phoneNumber,
      addressLine1: payload.addressLine1,
      addressLine2: payload.addressLine2 ?? null,
      postalCode: payload.postalCode,
      city: payload.city,
      state: payload.state,
      country: payload.country,
      // The first saved address becomes the default automatically
      isDefault: Number(addressStats?.total ?? 0) === 0,
    })
    .returning();

  return created;
};

const getMyAddresses = async (userId: string, query: TGetMyAddressesQuery) => {
  const qb = new DrizzleQueryBuilder(addresses, query)
    .addCondition(eq(addresses.userId, userId))
    .search([
      addresses.addressLine1,
      addresses.addressLine2,
      addresses.city,
      addresses.state,
      addresses.postalCode,
    ])
    .filter({
      city: addresses.city,
      state: addresses.state,
    })
    .sort(
      {
        city: addresses.city,
        state: addresses.state,
        postalCode: addresses.postalCode,
        country: addresses.country,
      },
      addresses.city,
    )
    .paginate(10, 50);

  const { limit, offset, orderBy, where } = qb.build();

  const [rows, metaInfo] = await Promise.all([
    db
      .select()
      .from(addresses)
      .where(where)
      .orderBy(desc(addresses.isDefault), ...orderBy)
      .offset(offset)
      .limit(limit),
    db.select({ total: count(addresses.id) }).from(addresses).where(where),
  ]);

  const meta = qb.getMeta(Number(metaInfo?.[0]?.total ?? 0));

  return {
    data: rows,
    meta,
  };
};

const getAllAddressesAdmin = async (query: TGetAllAddressesAdminQuery) => {
  const qb = new DrizzleQueryBuilder(addresses, query)
    .search([
      addresses.addressLine1,
      addresses.addressLine2,
      addresses.city,
      addresses.state,
      addresses.postalCode,
      addresses.phoneNumber,
    ])
    .filter({
      userId: addresses.userId,
      city: addresses.city,
      state: addresses.state,
    })
    .sort(
      {
        city: addresses.city,
        state: addresses.state,
        postalCode: addresses.postalCode,
        country: addresses.country,
      },
      addresses.city,
    )
    .paginate(10, 100);

  const { limit, offset, orderBy, where } = qb.build();

  const [rows, metaInfo] = await Promise.all([
    db
      .select({
        id: addresses.id,
        userId: addresses.userId,
        phoneNumber: addresses.phoneNumber,
        addressLine1: addresses.addressLine1,
        addressLine2: addresses.addressLine2,
        postalCode: addresses.postalCode,
        city: addresses.city,
        state: addresses.state,
        country: addresses.country,
        user: {
          id: users.id,
          name: users.name,
          email: users.email,
          phone: users.phone,
        },
      })
      .from(addresses)
      .leftJoin(users, eq(users.id, addresses.userId))
      .where(where)
      .orderBy(...orderBy)
      .offset(offset)
      .limit(limit),
    db.select({ total: count(addresses.id) }).from(addresses).where(where),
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

const getAddressById = async (
  id: string,
  userId: string,
  isAdminOrModerator: boolean,
) => {
  const [address] = await db
    .select()
    .from(addresses)
    .where(eq(addresses.id, id))
    .limit(1);

  if (!address) {
    throw new NotFoundError("Address not found.");
  }

  if (!isAdminOrModerator && address.userId !== userId) {
    throw new ForbiddenError("You do not have permission to view this address.");
  }

  return address;
};

const updateAddressById = async (
  id: string,
  userId: string,
  payload: TUpdateAddressPayload,
) => {
  const [existing] = await db
    .select()
    .from(addresses)
    .where(eq(addresses.id, id))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Address not found.");
  }

  if (existing.userId !== userId) {
    throw new ForbiddenError(
      "You do not have permission to modify this address.",
    );
  }

  const nextPhone = payload.phoneNumber ?? existing.phoneNumber;
  const nextLine1 = payload.addressLine1 ?? existing.addressLine1;
  const nextPostalCode = payload.postalCode ?? existing.postalCode;
  const nextCity = payload.city ?? existing.city;
  const nextState = payload.state ?? existing.state;

  if (nextPhone) {
    const [duplicate] = await db
      .select({ id: addresses.id })
      .from(addresses)
      .where(
        and(
          eq(addresses.userId, userId),
          ne(addresses.id, existing.id),
          eq(addresses.phoneNumber, nextPhone),
          eq(addresses.postalCode, nextPostalCode),
          sql`lower(${addresses.addressLine1}) = lower(${nextLine1})`,
          sql`lower(${addresses.city}) = lower(${nextCity})`,
          sql`lower(${addresses.state}) = lower(${nextState})`,
        ),
      )
      .limit(1);

    if (duplicate) {
      throw new ConflictError(
        "This address already exists in your address book.",
      );
    }
  }

  const updatedFields = removeUndefined(payload);

  const [updated] = await db
    .update(addresses)
    .set(updatedFields)
    .where(and(eq(addresses.id, existing.id), eq(addresses.userId, userId)))
    .returning();

  return updated;
};

const deleteAddressById = async (id: string, userId: string) => {
  const [existing] = await db
    .select()
    .from(addresses)
    .where(eq(addresses.id, id))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Address not found.");
  }

  if (existing.userId !== userId) {
    throw new ForbiddenError(
      "You do not have permission to delete this address.",
    );
  }

  const [deleted] = await db
    .delete(addresses)
    .where(and(eq(addresses.id, existing.id), eq(addresses.userId, userId)))
    .returning();

  // Promote another address when the default one was removed
  if (existing.isDefault) {
    const [next] = await db
      .select({ id: addresses.id })
      .from(addresses)
      .where(eq(addresses.userId, userId))
      .limit(1);
    if (next) {
      await db
        .update(addresses)
        .set({ isDefault: true })
        .where(eq(addresses.id, next.id));
    }
  }

  return deleted ?? existing;
};

const setDefaultAddress = async (id: string, userId: string) => {
  const [existing] = await db
    .select()
    .from(addresses)
    .where(eq(addresses.id, id))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Address not found.");
  }

  if (existing.userId !== userId) {
    throw new ForbiddenError(
      "You do not have permission to modify this address.",
    );
  }

  return db.transaction(async (tx) => {
    // Clear first: a partial unique index allows only one default per user
    await tx
      .update(addresses)
      .set({ isDefault: false })
      .where(and(eq(addresses.userId, userId), eq(addresses.isDefault, true)));

    const [updated] = await tx
      .update(addresses)
      .set({ isDefault: true })
      .where(eq(addresses.id, id))
      .returning();

    return updated!;
  });
};

export const addressServices = {
  createAddress,
  getMyAddresses,
  getAllAddressesAdmin,
  getAddressById,
  updateAddressById,
  deleteAddressById,
  setDefaultAddress,
};
