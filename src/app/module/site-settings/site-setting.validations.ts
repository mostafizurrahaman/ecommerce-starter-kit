import z from "zod";
import { SettingTypeEnum } from "@/app/db/schemas";
import {
  enumString,
  requiredEmail,
  requiredNumber,
  requiredStrBoolean,
  requiredString,
  urlString,
} from "@/app/utils";

export const settingKeys = SettingTypeEnum.enumValues;
export type TSettingKey = (typeof settingKeys)[number];

const shadcnColorRegex =
  /^(#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})|oklch\([^)]+\)|hsla?\([^)]+\)|rgba?\([^)]+\)|\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%(\s*\/\s*(\d+(\.\d+)?%?))?)$/;

const cssLengthRegex = /^(\d+(\.\d+)?(rem|px|em)|0)$/;

const phoneRegex = /^[+]?[\d\s-]{7,20}$/;

const nonNegativeNumber = (fieldName: string) =>
  requiredNumber(fieldName).min(0, {
    message: `${fieldName} cannot be negative`,
  });

const shadcnColorToken = (tokenName: string) =>
  requiredString(tokenName).regex(shadcnColorRegex, {
    message: `${tokenName} must be a valid CSS color (oklch, hsl, rgb, hex, or HSL triplet)`,
  });

const optionalShadcnColorToken = (tokenName: string) =>
  shadcnColorToken(tokenName).optional();

// ==========================================
// Per-Key Setting Value Schemas
// ==========================================

export const shadcnThemeSchema = z.object({
  background: shadcnColorToken("background"),
  foreground: shadcnColorToken("foreground"),
  card: shadcnColorToken("card"),
  "card-foreground": shadcnColorToken("card-foreground"),
  popover: shadcnColorToken("popover"),
  "popover-foreground": shadcnColorToken("popover-foreground"),
  primary: shadcnColorToken("primary"),
  "primary-foreground": shadcnColorToken("primary-foreground"),
  secondary: shadcnColorToken("secondary"),
  "secondary-foreground": shadcnColorToken("secondary-foreground"),
  muted: shadcnColorToken("muted"),
  "muted-foreground": shadcnColorToken("muted-foreground"),
  accent: shadcnColorToken("accent"),
  "accent-foreground": shadcnColorToken("accent-foreground"),
  destructive: shadcnColorToken("destructive"),
  "destructive-foreground": optionalShadcnColorToken("destructive-foreground"),
  border: shadcnColorToken("border"),
  input: shadcnColorToken("input"),
  ring: shadcnColorToken("ring"),
  radius: requiredString("radius")
    .regex(cssLengthRegex, {
      message: "radius must be a valid CSS length (e.g. 0.625rem, 8px, 0)",
    })
    .optional()
    .default("0.625rem"),
  "chart-1": optionalShadcnColorToken("chart-1"),
  "chart-2": optionalShadcnColorToken("chart-2"),
  "chart-3": optionalShadcnColorToken("chart-3"),
  "chart-4": optionalShadcnColorToken("chart-4"),
  "chart-5": optionalShadcnColorToken("chart-5"),
  sidebar: optionalShadcnColorToken("sidebar"),
  "sidebar-foreground": optionalShadcnColorToken("sidebar-foreground"),
  "sidebar-primary": optionalShadcnColorToken("sidebar-primary"),
  "sidebar-primary-foreground": optionalShadcnColorToken(
    "sidebar-primary-foreground",
  ),
  "sidebar-accent": optionalShadcnColorToken("sidebar-accent"),
  "sidebar-accent-foreground": optionalShadcnColorToken(
    "sidebar-accent-foreground",
  ),
  "sidebar-border": optionalShadcnColorToken("sidebar-border"),
  "sidebar-ring": optionalShadcnColorToken("sidebar-ring"),
});

export const siteMetaSchema = z.object({
  siteName: requiredString("Site name").max(120, {
    message: "Site name cannot exceed 120 characters",
  }),
  tagline: requiredString("Tagline")
    .max(200, { message: "Tagline cannot exceed 200 characters" })
    .optional()
    .nullable(),
  siteUrl: urlString("Site URL").optional().nullable(),
  logoUrl: urlString("Logo URL").optional().nullable(),
  faviconUrl: urlString("Favicon URL").optional().nullable(),
  metaTitle: requiredString("Meta title")
    .max(100, { message: "Meta title cannot exceed 100 characters" })
    .optional()
    .nullable(),
  metaDescription: requiredString("Meta description")
    .max(180, { message: "Meta description cannot exceed 180 characters" })
    .optional()
    .nullable(),
  ogImageUrl: urlString("OG image URL").optional().nullable(),
  keywords: z
    .array(requiredString("Keyword").max(50))
    .max(30, { message: "Cannot exceed 30 keywords" })
    .optional()
    .nullable(),
  copyrightText: requiredString("Copyright text")
    .max(200, { message: "Copyright text cannot exceed 200 characters" })
    .optional()
    .nullable(),
});

export const socialLinksSchema = z.object({
  facebook: urlString("Facebook URL").optional().nullable(),
  instagram: urlString("Instagram URL").optional().nullable(),
  youtube: urlString("YouTube URL").optional().nullable(),
  tiktok: urlString("TikTok URL").optional().nullable(),
  twitter: urlString("Twitter/X URL").optional().nullable(),
  linkedin: urlString("LinkedIn URL").optional().nullable(),
  pinterest: urlString("Pinterest URL").optional().nullable(),
  whatsapp: requiredString("WhatsApp")
    .max(255, { message: "WhatsApp value cannot exceed 255 characters" })
    .optional()
    .nullable(),
});

export const contactInfoSchema = z.object({
  email: requiredEmail("Contact email"),
  supportEmail: requiredEmail("Support email").optional().nullable(),
  phone: requiredString("Phone").regex(phoneRegex, {
    message: "Phone must be a valid phone number",
  }),
  altPhone: requiredString("Alternate phone")
    .regex(phoneRegex, {
      message: "Alternate phone must be a valid phone number",
    })
    .optional()
    .nullable(),
  whatsappNumber: requiredString("WhatsApp number")
    .regex(phoneRegex, {
      message: "WhatsApp number must be a valid phone number",
    })
    .optional()
    .nullable(),
  address: requiredString("Address").max(500, {
    message: "Address cannot exceed 500 characters",
  }),
  city: requiredString("City")
    .max(100, { message: "City cannot exceed 100 characters" })
    .optional()
    .nullable(),
  country: requiredString("Country")
    .max(100, { message: "Country cannot exceed 100 characters" })
    .optional()
    .nullable(),
  businessHours: requiredString("Business hours")
    .max(200, { message: "Business hours cannot exceed 200 characters" })
    .optional()
    .nullable(),
  googleMapsUrl: urlString("Google Maps URL").optional().nullable(),
});

export const shippingChargeSchema = z.object({
  insideDhaka: nonNegativeNumber("Inside Dhaka charge"),
  outsideDhaka: nonNegativeNumber("Outside Dhaka charge"),
  freeShippingThreshold: nonNegativeNumber("Free shipping threshold")
    .optional()
    .nullable(),
  isFreeShippingEnabled: requiredStrBoolean("isFreeShippingEnabled")
    .optional()
    .default(false),
  estimatedDaysInsideDhaka: requiredString("Estimated days inside Dhaka")
    .max(100)
    .optional()
    .nullable(),
  estimatedDaysOutsideDhaka: requiredString("Estimated days outside Dhaka")
    .max(100)
    .optional()
    .nullable(),
});

export const deliveryFeeTypeSchema = z.object({
  insideDhaka: nonNegativeNumber("Inside Dhaka delivery fee"),
  outsideDhaka: nonNegativeNumber("Outside Dhaka delivery fee"),
});

const optionalAccount = (fieldName: string) =>
  requiredString(fieldName).max(100).optional().nullable();

/** Merchant account details shown to customers who pay manually (bKash / Nagad / Rocket / bank). */
export const paymentDetailsSchema = z.object({
  bkash: optionalAccount("bKash number"),
  nagad: optionalAccount("Nagad number"),
  rocket: optionalAccount("Rocket number"),
  bankName: optionalAccount("Bank name"),
  bankAccountName: optionalAccount("Bank account name"),
  bankAccountNumber: optionalAccount("Bank account number"),
  bankBranch: optionalAccount("Bank branch"),
  instructions: requiredString("Instructions").max(500).optional().nullable(),
});

export const settingSchemasByKey = {
  light_theme: shadcnThemeSchema,
  dark_theme: shadcnThemeSchema,
  site_meta: siteMetaSchema,
  social_links: socialLinksSchema,
  contact_info: contactInfoSchema,
  shipping_charge: shippingChargeSchema,
  delivery_fee_type: deliveryFeeTypeSchema,
  payment_details: paymentDetailsSchema,
} as const;

export const partialSettingSchemasByKey = {
  light_theme: shadcnThemeSchema.partial(),
  dark_theme: shadcnThemeSchema.partial(),
  site_meta: siteMetaSchema.partial(),
  social_links: socialLinksSchema.partial(),
  contact_info: contactInfoSchema.partial(),
  shipping_charge: shippingChargeSchema.partial(),
  delivery_fee_type: deliveryFeeTypeSchema.partial(),
  payment_details: paymentDetailsSchema.partial(),
} as const;

// ==========================================
// Route Schemas
// ==========================================

const settingKeyParamsSchema = z.object({
  params: z.object({
    key: enumString(settingKeys, "Setting key"),
  }),
});

const upsertSettingSchema = z
  .object({
    params: z.object({
      key: enumString(settingKeys, "Setting key"),
    }),
    body: z.record(z.string(), z.unknown()),
  })
  .superRefine((data, ctx) => {
    const schema = settingSchemasByKey[data.params.key];
    const parsed = schema.safeParse(data.body);

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["body", ...issue.path],
          message: issue.message,
        });
      }
    }
  });

const patchSettingSchema = z
  .object({
    params: z.object({
      key: enumString(settingKeys, "Setting key"),
    }),
    body: z
      .record(z.string(), z.unknown())
      .refine((obj) => Object.keys(obj).length > 0, {
        message: "At least one field must be provided to update",
      }),
  })
  .superRefine((data, ctx) => {
    const schema = partialSettingSchemasByKey[data.params.key];
    const parsed = schema.safeParse(data.body);

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["body", ...issue.path],
          message: issue.message,
        });
      }
    }
  });

export const siteSettingValidations = {
  settingKeyParamsSchema,
  upsertSettingSchema,
  patchSettingSchema,
};

export type TShadcnThemeValue = z.infer<typeof shadcnThemeSchema>;
export type TSiteMetaValue = z.infer<typeof siteMetaSchema>;
export type TSocialLinksValue = z.infer<typeof socialLinksSchema>;
export type TContactInfoValue = z.infer<typeof contactInfoSchema>;
export type TShippingChargeValue = z.infer<typeof shippingChargeSchema>;
export type TDeliveryFeeTypeValue = z.infer<typeof deliveryFeeTypeSchema>;
