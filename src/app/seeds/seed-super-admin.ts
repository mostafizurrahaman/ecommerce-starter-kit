import { eq } from "drizzle-orm";
import { configs } from "../configs";
import { db } from "../db";
import { users } from "../db/schemas";
import { hashPassword, logger } from "../utils";

/** Creates the super admin from env vars if none exists. Returns its id. */
export const seedSuperAdmin = async (): Promise<string> => {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, "super_admin"))
    .limit(1);

  if (existing) {
    logger.info("Super admin already exists.");
    return existing.id;
  }

  const passwordHash = await hashPassword(
    configs.superAdmin.password,
    configs.passwordSaltRound,
  );

  const [created] = await db
    .insert(users)
    .values({
      name: configs.site.name,
      email: configs.superAdmin.email,
      phone: configs.superAdmin.phone,
      passwordHash,
      role: "super_admin",
      status: "active",
      isOtpVerified: true,
      verifiedAt: new Date(),
    })
    .returning({ id: users.id });

  logger.info("Super admin created.");
  return created!.id;
};
