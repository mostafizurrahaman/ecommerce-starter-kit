import { z, ZodIssueCode } from "zod";

/**
 * Simple string enum validator.
 *
 * Accepts only one of the exact allowed values.
 * @param values - The tuple of allowed enum strings
 * @param fieldName - Field name for error messages
 */
export const enumString = <T extends readonly string[]>(
  values: T,
  fieldName = "Value",
) =>
  z.enum(values, {
    error: (issue) => {
      if (issue.code === ZodIssueCode.invalid_value) {
        return {
          message: `${fieldName} must be one of: ${values.join(", ")}`,
        };
      }
      return { message: `${fieldName} must be a valid string` };
    },
  });

/**
 * Simple string enum validator.
 *
 * Accepts only one of the exact allowed values.
 * @param values - The tuple of allowed enum strings
 * @param fieldName - Field name for error messages
 */
export const optionalEnumString = <T extends readonly string[]>(
  values: T,
  fieldName = "Value",
) => enumString(values, fieldName).optional();

/**
 * Simple string enum validator.
 *
 * Accepts only one of the exact allowed values.
 * @param values - The tuple of allowed enum strings
 * @param fieldName - Field name for error messages
 */
export const nullableEnumString = <T extends readonly string[]>(
  values: T,
  fieldName = "Value",
) => enumString(values, fieldName).nullable();

export const enumStrBoolean = (fieldName = "Value") => {
  return z
    .union(
      [
        z
          .string({
            error: `${fieldName} should be true or false`,
          })
          .refine((value) => {
            const normalized = value.trim().toLowerCase();
            return normalized === "true" || normalized === "false";
          })
          .transform((val) => val.trim().toLowerCase() === "true"),
        z.boolean({
          error: `${fieldName} should be true or false`,
        }),
      ],
      { error: `${fieldName} should be true or false` },
    )
    .optional()
    .default(false);
};
