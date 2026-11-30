import { db, type TDb } from "@/app/db";
import { categories } from "@/app/db/schemas";
import { BadRequest, ConflictError } from "@/app/errors";
import { inArray } from "drizzle-orm";

interface IDescendent {
  id: string;
  parentId: string | null;
  depth: number;
  title: string;
  slug: string;
  relativeLevel: number;
}
class CategoryUtils {
  constructor(private readonly db: TDb) {}

  checkIsDuplicateCategorySlug = async (slug: string, id?: string) => {
    console.log({
      slug,
      id,
    });
    const isDuplicate = await this.db.query.categories.findFirst({
      where: {
        slug,
        ...(id ? { id: { ne: id } } : {}),
      },
    });

    console.log(isDuplicate);

    if (isDuplicate) {
      throw new ConflictError("Duplicate slug not allowed.");
    }
  };

  getCategoryDescendants = async (categoryId: string) => {
    const descendants: IDescendent[] = [];
    const visited = new Set<string>([categoryId]);

    let currentParentIds: string[] = [categoryId];
    let level = 1;

    while (currentParentIds.length > 0) {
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

        visited.add(child.id);

        descendants.push({
          ...child,
          relativeLevel: level,
        });

        nextLevelIds.push(child.id);
      }

      currentParentIds = nextLevelIds;
      level++;
    }

    return descendants;
  };
}

export const { getCategoryDescendants, checkIsDuplicateCategorySlug } =
  new CategoryUtils(db);
