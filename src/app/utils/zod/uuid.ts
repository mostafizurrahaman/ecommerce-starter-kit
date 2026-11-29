import { requiredString } from "./string";

export const requiredUUID = (fieldName: string) => {
  return requiredString(fieldName).uuid(
    `Invalid ${fieldName?.toLowerCase()} ID`,
  );
};
