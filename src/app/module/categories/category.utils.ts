import { db, type TDb } from "@/app/db";
import { categories } from "@/app/db/schemas";
import { BadRequest, ConflictError } from "@/app/errors";
import { inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

interface IDescendent {
  id: string;
  parentId: string | null;
  depth: number;
  title: string;
  slug: string;
  relativeLevel: number;
}
class CategoryUtils {
  constructor(private readonly db: TDb) {
    this.db = db;
  }

  async checkIsDuplicateCategorySlug(slug: string) {
    const isDuplicate = await this.db.query.categories.findFirst({
      where: {
        slug,
      },
    });

    if (isDuplicate) {
      throw new ConflictError("Duplicate slug not allowed.");
    }
  }

  async getCategoryDescendants(categoryId: string) {
    const descendants: IDescendent[] = [];
    const visited = new Set<string>([categoryId]);

    let currentParentIds: string[] = [categoryId];

    let level: number = 1;

    while (currentParentIds?.length > 0) {
      const children = await this.db
        .select({
          id: categories.id,
          parentId: categories.parentId,
          title: categories.title,
          slug: categories.slug,
          depth: categories.depth,
        })
        .from(categories)
        .where(inArray(categories.parentId, currentParentIds));

      const nextLevelIds: string[] = [];
      for (const child of children) {
        if (visited.has(child.id)) continue;

        // add to visited:
        visited.add(child.id);

        descendants.push({
          ...child,
          relativeLevel: level,
        });

        nextLevelIds.push(child.id);
      }

      currentParentIds = nextLevelIds;

      level += 1;
    }

    return descendants;
  }

}

export const { getCategoryDescendants, checkIsDuplicateCategorySlug } =
  new CategoryUtils(db);
