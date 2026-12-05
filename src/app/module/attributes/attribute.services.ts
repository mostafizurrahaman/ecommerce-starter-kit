import { attributes } from "./../../db/schemas/attributes";
import { db } from "../../db";
import { attribute_values, attributes } from "../../db/schemas";
import { BadRequest, ConflictError, NotFoundError } from "../../errors";
import { generateSlug } from "../../utils";
import { removeUndefined } from "../../utils/remove-undefined";
import type {
  TCreateAttributePayloadType,
  TGetAllAttributeQuery,
  TUpdateAttributePayloadType,
} from "./attribute.validations";
import { count, eq } from "drizzle-orm";
import { DrizzleQueryBuilder } from "../../utils/drizzle-builder";

const createAttribute = async (payload: TCreateAttributePayloadType) => {
  const { name, displayType, sortOrder } = payload;

  const slug = generateSlug(name);

  // Is there any duplicate slug:
  const duplicateSlug = await db.query.attributes.findFirst({
    where: {
      slug,
    },
  });

  if (duplicateSlug) {
    throw new NotFoundError("Already have an attribute with this ID.");
  }

  // Create attribute values:
  const attribute = await db
    .insert(attributes)
    .values({
      name,
      slug,
      displayType,
      sortOrder,
    })
    .returning();

  return attribute;
};

const updateAttributeByID = async (
  id: string,
  payload: TUpdateAttributePayloadType,
) => {
  const [existingAttribute] = await db
    .select({
      id: attributes.id,
      name: attributes.name,
      displayType: attributes.displayType,
      sortOrder: attributes.sortOrder,
      createdAt: attributes.createdAt,
      updatedAt: attributes.updatedAt,
      attributeValues: count(attribute_values.id),
    })
    .from(attributes)
    .leftJoin(attribute_values, eq(attribute_values.attributeId, attributes.id))
    .where(eq(attributes.id, id))
    .groupBy(attributes.id);

  if (!existingAttribute) {
    throw new NotFoundError("Attribute not found.");
  }

  if (
    payload.displayType !== undefined &&
    payload.displayType !== existingAttribute.displayType &&
    Number(existingAttribute.attributeValues) > 0
  ) {
    throw new BadRequest(
      "Cannot change displayType while attribute values already exist.",
    );
  }

  let newSlug: string = existingAttribute.name;
  if (payload.name !== undefined && payload.name !== existingAttribute.name) {
    const slug = generateSlug(payload.name);
    const duplicateSlug = await db.query.attributes.findFirst({
      where: {
        slug,
        id: {
          ne: existingAttribute.id,
        },
      },
    });

    if (duplicateSlug) {
      throw new ConflictError("Already have an attribute with this ID.");
    }
  }

  // Check is attribute used
  const updatedFields = removeUndefined(payload);

  // Create attribute values:
  const attribute = db.update(attributes).set({
    ...updatedFields,
    slug: newSlug,
  });

  return attribute;
};

const getAttributeByID = async (id: string) => {
  const [attribute] = await db
    .select({
      id: attributes.id,
      name: attributes.name,
      displayType: attributes.displayType,
      sortOrder: attributes.sortOrder,
      createdAt: attributes.createdAt,
      updatedAt: attributes.updatedAt,
      attributeValues: count(attribute_values.id),
    })
    .from(attributes)
    .where(eq(attributes.id, id))
    .leftJoin(attribute_values, eq(attribute_values.attributeId, attributes.id))
    .groupBy(attributes.id);

  if (!attribute) {
    throw new NotFoundError("Attribute not found.");
  }

  return attribute;
};

const getAllAttributes = async (query: TGetAllAttributeQuery) => {
  // const { attributeId, page, limit, sortBy, sortOrder, searchTerm } = query;

  const qb = new DrizzleQueryBuilder(attributes, query)
    .search([attributes.name, attributes.slug])
    .filter({
      attributeId: attributes.id,
    })
    .sort(
      {
        name: attributes.name,
        sortOrder: attributes.sortOrder,
        createdAt: attributes.createdAt,
        updatedAt: attributes.updatedAt,
      },
      attributes.createdAt,
    )
    .paginate(10, 100);

  // Build the query:
  const { limit, where, offset, orderBy } = qb.build();

  // Execute the query:
  const [result, metaInfo] = await Promise.all([
    db
      .select({
        id: attributes.id,
        name: attributes.name,
        displayType: attributes.displayType,
        sortOrder: attributes.sortOrder,
        createdAt: attributes.createdAt,
        updatedAt: attributes.updatedAt,
        attributeValues: count(attribute_values.id),
      })
      .from(attributes)
      .where(where)
      .leftJoin(
        attribute_values,
        eq(attribute_values.attributeId, attributes.id),
      )
      .groupBy(attributes.id),
    db
      .select({
        total: count(attributes.id),
      })
      .from(attributes)
      .where(where),
  ]);

  const meta = qb.getMeta(metaInfo?.[0]?.total as number);

  return {
    data: result,
    meta,
  };
};

const deleteAttributeById = async (id: string) => {
  const existingAttribute = await db.query.attributes.findFirst({
    where: {
      id,
    },
  });

  if (!existingAttribute) {
    throw new NotFoundError("Attribute not found.");
  }

  await db
    .delete(attributes)
    .where(eq(attributes.id, existingAttribute.id))
    .returning();

  return existingAttribute;
};

export const attributeServices = {
  createAttribute,
  updateAttributeByID,
  getAttributeByID,
  getAllAttributes,
  deleteAttributeById,
};
