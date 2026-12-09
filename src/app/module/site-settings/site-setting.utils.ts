import { inArray } from "drizzle-orm";
import { db, type TDb } from "@/app/db";
import { siteSettings } from "@/app/db/schemas";
import { BadRequest } from "@/app/errors";
import {
  settingSchemasByKey,
  type TDeliveryFeeTypeValue,
  type TSettingKey,
  type TShadcnThemeValue,
  type TShippingChargeValue,
} from "./site-setting.validations";

export const DEFAULT_SHADCN_LIGHT_THEME: TShadcnThemeValue = {
  background: "oklch(1 0 0)",
  foreground: "oklch(0.145 0 0)",
  card: "oklch(1 0 0)",
  "card-foreground": "oklch(0.145 0 0)",
  popover: "oklch(1 0 0)",
  "popover-foreground": "oklch(0.145 0 0)",
  primary: "oklch(0.205 0 0)",
  "primary-foreground": "oklch(0.985 0 0)",
  secondary: "oklch(0.97 0 0)",
  "secondary-foreground": "oklch(0.205 0 0)",
  muted: "oklch(0.97 0 0)",
  "muted-foreground": "oklch(0.556 0 0)",
  accent: "oklch(0.97 0 0)",
  "accent-foreground": "oklch(0.205 0 0)",
  destructive: "oklch(0.577 0.245 27.325)",
  "destructive-foreground": "oklch(0.985 0 0)",
  border: "oklch(0.922 0 0)",
  input: "oklch(0.922 0 0)",
  ring: "oklch(0.708 0 0)",
  radius: "0.625rem",
  "chart-1": "oklch(0.646 0.222 41.116)",
  "chart-2": "oklch(0.6 0.118 184.704)",
  "chart-3": "oklch(0.398 0.07 227.392)",
  "chart-4": "oklch(0.828 0.189 84.429)",
  "chart-5": "oklch(0.769 0.188 70.08)",
  sidebar: "oklch(0.985 0 0)",
  "sidebar-foreground": "oklch(0.145 0 0)",
  "sidebar-primary": "oklch(0.205 0 0)",
  "sidebar-primary-foreground": "oklch(0.985 0 0)",
  "sidebar-accent": "oklch(0.97 0 0)",
  "sidebar-accent-foreground": "oklch(0.205 0 0)",
  "sidebar-border": "oklch(0.922 0 0)",
  "sidebar-ring": "oklch(0.708 0 0)",
};

export const DEFAULT_SHADCN_DARK_THEME: TShadcnThemeValue = {
  background: "oklch(0.145 0 0)",
  foreground: "oklch(0.985 0 0)",
  card: "oklch(0.205 0 0)",
  "card-foreground": "oklch(0.985 0 0)",
  popover: "oklch(0.205 0 0)",
  "popover-foreground": "oklch(0.985 0 0)",
  primary: "oklch(0.922 0 0)",
  "primary-foreground": "oklch(0.205 0 0)",
  secondary: "oklch(0.269 0 0)",
  "secondary-foreground": "oklch(0.985 0 0)",
  muted: "oklch(0.269 0 0)",
  "muted-foreground": "oklch(0.708 0 0)",
  accent: "oklch(0.269 0 0)",
  "accent-foreground": "oklch(0.985 0 0)",
  destructive: "oklch(0.704 0.191 22.216)",
  "destructive-foreground": "oklch(0.985 0 0)",
  border: "oklch(1 0 0 / 10%)",
  input: "oklch(1 0 0 / 15%)",
  ring: "oklch(0.556 0 0)",
  radius: "0.625rem",
  "chart-1": "oklch(0.488 0.243 264.376)",
  "chart-2": "oklch(0.696 0.17 162.48)",
  "chart-3": "oklch(0.769 0.188 70.08)",
  "chart-4": "oklch(0.627 0.265 303.9)",
  "chart-5": "oklch(0.645 0.246 16.439)",
  sidebar: "oklch(0.205 0 0)",
  "sidebar-foreground": "oklch(0.985 0 0)",
  "sidebar-primary": "oklch(0.488 0.243 264.376)",
  "sidebar-primary-foreground": "oklch(0.985 0 0)",
  "sidebar-accent": "oklch(0.269 0 0)",
  "sidebar-accent-foreground": "oklch(0.985 0 0)",
  "sidebar-border": "oklch(1 0 0 / 10%)",
  "sidebar-ring": "oklch(0.556 0 0)",
};

export const validateMergedSettingValue = (
  key: TSettingKey,
  mergedValue: Record<string, unknown>,
) => {
  const schema = settingSchemasByKey[key];
  const parsed = schema.safeParse(mergedValue);

  if (!parsed.success) {
    const firstMessage =
      parsed.error.issues[0]?.message ?? "Invalid site setting value.";
    throw new BadRequest(firstMessage);
  }

  return parsed.data;
};

export const getDeliveryFeeConfig = async (
  executor: Pick<TDb, "select"> = db,
): Promise<TDeliveryFeeTypeValue | null> => {
  const rows = await executor
    .select({
      key: siteSettings.key,
      value: siteSettings.value,
    })
    .from(siteSettings)
    .where(inArray(siteSettings.key, ["delivery_fee_type", "shipping_charge"]));

  const deliveryFeeRow = rows.find((r) => r.key === "delivery_fee_type");
  if (deliveryFeeRow?.value) {
    const parsed = settingSchemasByKey.delivery_fee_type.safeParse(
      deliveryFeeRow.value,
    );
    if (parsed.success) {
      return parsed.data;
    }
  }

  const shippingRow = rows.find((r) => r.key === "shipping_charge");
  if (shippingRow?.value) {
    const parsed = settingSchemasByKey.shipping_charge.safeParse(
      shippingRow.value,
    );
    if (parsed.success) {
      const val = parsed.data as TShippingChargeValue;
      return {
        insideDhaka: val.insideDhaka,
        outsideDhaka: val.outsideDhaka,
      };
    }
  }

  return null;
};
