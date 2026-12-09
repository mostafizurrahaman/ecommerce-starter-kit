import { asc, eq } from "drizzle-orm";
import { db } from "@/app/db";
import { siteSettings } from "@/app/db/schemas";
import { NotFoundError } from "@/app/errors";
import { removeUndefined } from "@/app/utils/remove-undefined";
import {
  DEFAULT_SHADCN_DARK_THEME,
  DEFAULT_SHADCN_LIGHT_THEME,
  validateMergedSettingValue,
} from "./site-setting.utils";
import {
  partialSettingSchemasByKey,
  settingKeys,
  settingSchemasByKey,
  type TSettingKey,
} from "./site-setting.validations";

const getThemeDefault = (key: TSettingKey) => {
  if (key === "light_theme") return DEFAULT_SHADCN_LIGHT_THEME;
  if (key === "dark_theme") return DEFAULT_SHADCN_DARK_THEME;
  return null;
};

const getAllSiteSettings = async () => {
  const rows = await db
    .select()
    .from(siteSettings)
    .orderBy(asc(siteSettings.key));

  const rowMap = new Map(rows.map((row) => [row.key, row]));

  const settings = Object.fromEntries(
    settingKeys.map((key) => {
      const existing = rowMap.get(key);
      if (existing) {
        return [key, existing.value];
      }
      return [key, getThemeDefault(key)];
    }),
  ) as Record<TSettingKey, unknown>;

  return {
    settings,
    entries: rows,
  };
};

const getSiteSettingByKey = async (key: TSettingKey) => {
  const [row] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, key))
    .limit(1);

  if (!row) {
    const themeDefault = getThemeDefault(key);
    if (themeDefault) {
      return {
        id: null,
        key,
        value: themeDefault,
        isDefault: true,
        createdAt: null,
        updatedAt: null,
      };
    }

    throw new NotFoundError(`Site setting "${key}" has not been configured yet.`);
  }

  return {
    ...row,
    isDefault: false,
  };
};

const getThemePresets = async () => ({
  light_theme: DEFAULT_SHADCN_LIGHT_THEME,
  dark_theme: DEFAULT_SHADCN_DARK_THEME,
});

const upsertSiteSetting = async (
  key: TSettingKey,
  value: Record<string, unknown>,
) => {
  const normalizedValue = settingSchemasByKey[key].parse(value);
  const now = new Date();

  const [saved] = await db
    .insert(siteSettings)
    .values({
      key,
      value: normalizedValue,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: siteSettings.key,
      set: {
        value: normalizedValue,
        updatedAt: now,
      },
    })
    .returning();

  return saved!;
};

const patchSiteSetting = async (
  key: TSettingKey,
  partialValue: Record<string, unknown>,
) => {
  const normalizedPartial = partialSettingSchemasByKey[key].parse(partialValue);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, key))
      .limit(1);

    const themeDefault = getThemeDefault(key);

    if (!existing && !themeDefault) {
      throw new NotFoundError(
        `Site setting "${key}" has not been configured yet. Use PUT to create it first.`,
      );
    }

    const baseValue =
      (existing?.value as Record<string, unknown> | null) ??
      (themeDefault as unknown as Record<string, unknown>);

    const cleanedPartial = removeUndefined(normalizedPartial);
    const mergedValue = {
      ...baseValue,
      ...cleanedPartial,
    };

    const validatedValue = validateMergedSettingValue(key, mergedValue);
    const now = new Date();

    const [saved] = await tx
      .insert(siteSettings)
      .values({
        key,
        value: validatedValue,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: {
          value: validatedValue,
          updatedAt: now,
        },
      })
      .returning();

    return saved!;
  });
};

const deleteSiteSettingByKey = async (key: TSettingKey) => {
  const [deleted] = await db
    .delete(siteSettings)
    .where(eq(siteSettings.key, key))
    .returning();

  if (!deleted) {
    throw new NotFoundError(`Site setting "${key}" not found.`);
  }

  return deleted;
};

export const siteSettingServices = {
  getAllSiteSettings,
  getSiteSettingByKey,
  getThemePresets,
  upsertSiteSetting,
  patchSiteSetting,
  deleteSiteSettingByKey,
};
