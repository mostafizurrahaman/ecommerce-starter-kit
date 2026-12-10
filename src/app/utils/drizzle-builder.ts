import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
  type SQL,
} from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";

export type TQueryParams<T = Record<string, unknown>> = T;

export type TFilterOperator =
  | "eq"
  | "ne"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "in"
  | "nin";
export type TFilterConfig =
  | AnyPgColumn
  | { column: AnyPgColumn; operator: TFilterOperator };

export class DrizzleQueryBuilder<TTable extends PgTable> {
  // Input variables
  private table: TTable;
  private query: TQueryParams;

  // Output variables
  private conditions: SQL[] = [];
  private orderByClauses: SQL[] = [];
  private pageNumber: number = 1;
  private limitNumber: number = 10;

  // Constructor:
  constructor(table: TTable, query: TQueryParams) {
    this.table = table;
    this.query = query;
  }

  // Search:
  search(searchableColumns: AnyPgColumn[]) {
    const searchTerm = this.query?.searchTerm as string | undefined;

    if (
      searchTerm?.trim() &&
      searchableColumns &&
      Array.isArray(searchableColumns) &&
      searchableColumns.length > 0
    ) {
      const uniqueCols = new Set(searchableColumns);
      const searchConditions: SQL[] = [...uniqueCols]?.map((col) =>
        ilike(col, `%${searchTerm?.trim()}%`),
      );

      this.conditions.push(or(...searchConditions)!);
    }

    return this;
  }

  //   Filter:
  filter(filterMap: Record<string, TFilterConfig>) {
    for (const [key, config] of Object.entries(filterMap)) {
      const value = this.query?.[key];
      if (value === undefined || value === "") continue;

      // Identify columns
      const column = "column" in config ? config.column : config;
      const operator = "operator" in config ? config.operator : "eq";

      // Handle Nullish field for filter:
      if (value === "null" || value === null) {
        this.conditions.push(
          operator === "ne" ? isNotNull(column) : isNull(column),
        );
        continue;
      }

      switch (operator) {
        case "eq":
          this.conditions.push(eq(column, value));
          break;
        case "ne":
          this.conditions.push(ne(column, value));
          break;
        case "gt":
          this.conditions.push(gt(column, value));
          break;
        case "gte":
          this.conditions.push(gte(column, value));
          break;
        case "lt":
          this.conditions.push(lt(column, value));
          break;
        case "lte":
          this.conditions.push(lte(column, value));
          break;
        case "in":
        case "nin":
          const list = Array.isArray(value)
            ? value
            : String(value)
                ?.split(",")
                .map((v) => v.trim());

          const listSet = new Set<string>(list);

          if (listSet.size > 0) {
            this.conditions.push(
              operator === "in"
                ? inArray(column, [...listSet])
                : notInArray(column, [...listSet]),
            );
          }
          break;
      }
    }
    return this;
  }

  // Add conditions:
  addCondition(condition: SQL) {
    this.conditions.push(condition);

    return this;
  }

  // Sortable Fields:

  sort(
    sortableColumns: Record<string, AnyPgColumn>,
    defaultColumn?: AnyPgColumn,
  ) {
    const sortBy = this.query.sortBy as string | undefined;
    const sortOrder =
      (this.query.sortOrder as string | undefined)?.toLowerCase() ?? "desc";
    const direction = sortOrder == "desc" ? desc : asc;

    if (sortBy && sortableColumns[sortBy]) {
      this.orderByClauses.push(direction(sortableColumns[sortBy]));
    } else if (defaultColumn) {
      this.orderByClauses.push(direction(defaultColumn));
    }

    return this;
  }

  // Paginate:
  paginate(defaultLimit: number = 10, maxLimit: number = 100) {
    const page = Number(this.query.page) || 1;
    const limit = Number(this.query.limit) || defaultLimit;

    this.pageNumber = Math.max(1, page);
    this.limitNumber = Math.min(Math.max(1, limit), maxLimit);

    return this;
  }

  // Build:
  build(): {
    where: SQL | undefined;
    orderBy: SQL[];
    limit: number;
    offset: number;
    page: number;
  } {
    const where = this.conditions.length ? and(...this.conditions) : undefined;
    const offset = (this.pageNumber - 1) * this.limitNumber;
    return {
      where: where,
      orderBy: this.orderByClauses,
      limit: this.limitNumber,
      offset: offset ?? 0,
      page: this.pageNumber,
    };
  }

  // Combined WHERE clause, optionally with extra conditions (e.g. ownership)
  getWhere(extraConditions: SQL[] = []): SQL | undefined {
    const all = [...this.conditions, ...extraConditions];
    return all.length ? and(...all) : undefined;
  }

  getOrderBy(): SQL[] {
    return this.orderByClauses;
  }

  getPagination(): { limit: number; offset: number; page: number } {
    const { limit, offset, page } = this.build();
    return { limit, offset, page };
  }

  //   Pagination Meta
  getMeta(total: number) {
    const totalPages = Math.ceil(total / this.limitNumber);
    return {
      page: this.pageNumber,
      limit: this.limitNumber,
      total,
      totalPages,
      hasNext: this.pageNumber < totalPages,
      hasPrev: this.pageNumber > 1,
      nextPage: this.pageNumber < totalPages ? this.pageNumber + 1 : null,
      prevPage: this.pageNumber > 1 ? this.pageNumber - 1 : null,
    };
  }
}
