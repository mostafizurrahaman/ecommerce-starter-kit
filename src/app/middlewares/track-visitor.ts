import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import { sql } from "drizzle-orm";
import { configs } from "@/app/configs";
import { db } from "@/app/db";
import { visitorActivities } from "@/app/db/schemas";
import { verifyToken } from "@/app/utils";

export const VISITOR_COOKIE_NAME = "visitorId";

export const getHourBucket = (date = new Date()): Date => {
  const bucket = new Date(date);
  bucket.setUTCMinutes(0, 0, 0);
  return bucket;
};

export const resolveVisitorIdentity = (
  req: Request,
  explicitVisitorId?: string,
): { visitorKey: string; userId: string | null } => {
  let userId: string | null = null;

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    if (token) {
      try {
        const decoded = verifyToken(token, configs.jwt.accessToken.secret) as {
          id?: string;
        } | null;
        if (decoded?.id) {
          userId = decoded.id;
        }
      } catch {
        // Ignore invalid/expired tokens in passive visitor tracking
      }
    }
  }

  if (userId) {
    return {
      visitorKey: `user:${userId}`.slice(0, 128),
      userId,
    };
  }

  const headerVisitorId =
    explicitVisitorId ||
    (typeof req.headers["x-visitor-id"] === "string"
      ? req.headers["x-visitor-id"].trim()
      : undefined) ||
    (typeof req.cookies?.[VISITOR_COOKIE_NAME] === "string"
      ? req.cookies[VISITOR_COOKIE_NAME].trim()
      : undefined);

  if (headerVisitorId) {
    return {
      visitorKey: `session:${headerVisitorId}`.slice(0, 128),
      userId: null,
    };
  }

  const rawIp = req.ip || req.socket.remoteAddress || "unknown";
  const ua = req.headers["user-agent"] || "unknown";
  const hash = crypto
    .createHash("sha256")
    .update(`${rawIp}|${ua}`)
    .digest("hex")
    .slice(0, 32);

  return {
    visitorKey: `anon:${hash}`,
    userId: null,
  };
};

export const recordVisitorActivity = async (
  visitorKey: string,
  userId: string | null,
  now = new Date(),
) => {
  const bucketHour = getHourBucket(now);

  await db
    .insert(visitorActivities)
    .values({
      visitorKey,
      userId,
      bucketHour,
      hitCount: 1,
      lastSeenAt: now,
    })
    .onConflictDoUpdate({
      target: [visitorActivities.visitorKey, visitorActivities.bucketHour],
      set: {
        lastSeenAt: now,
        hitCount: sql`${visitorActivities.hitCount} + 1`,
        ...(userId ? { userId } : {}),
      },
    });
};

export const trackVisitor = (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  if (req.method === "OPTIONS") {
    return next();
  }

  const { visitorKey, userId } = resolveVisitorIdentity(req);
  recordVisitorActivity(visitorKey, userId).catch(() => {
    // Passive tracking must never fail a user request
  });

  next();
};
