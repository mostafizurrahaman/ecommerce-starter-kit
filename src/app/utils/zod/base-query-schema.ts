import {
  categoryDefaultSortableField,
  categorySortableFields,
  sortOrderValues,
} from "@/app/constants";
import { optionalEnumString } from "./enum";
import { positiveNumber } from "./number";
import { optionalString } from "./string";

export const getBaseQuerySchema = (
  sortableFields: string[],
  defaultSortableField: string,
  defaultLimit: number = 10,
) => ({
  page: positiveNumber("Page").default(1).optional(),
  limit: positiveNumber("Limit").default(defaultLimit).optional(),
  searchTerm: optionalString("Search term"),
  sortBy: optionalEnumString(sortableFields, "Sort by").default(
    defaultSortableField,
  ),
  sortOrder: optionalEnumString(sortOrderValues, "Sort order").default("desc"),
});
