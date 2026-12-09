import { and, gte, lte, sql } from "drizzle-orm";
import { db } from "@/app/db";
import { visitorActivities } from "@/app/db/schemas";
import { recordVisitorActivity } from "@/app/middlewares/track-visitor";
import type {
  TGetVisitorAnalyticsQuery,
  TVisitorAnalyticsPeriod,
} from "./analytics.validations";

const recordHeartbeat = async (visitorKey: string, userId: string | null) => {
  const now = new Date();
  await recordVisitorActivity(visitorKey, userId, now);

  return {
    visitorKey,
    recordedAt: now,
  };
};

const getLiveVisitorSummary = async (activeWindowMinutes = 1) => {
  const now = new Date();
  const activeCutoff = new Date(
    now.getTime() - activeWindowMinutes * 60 * 1000,
  );
  const fiveMinCutoff = new Date(now.getTime() - 5 * 60 * 1000);

  const [live] = await db
    .select({
      activeNow: sql<number>`count(distinct ${visitorActivities.visitorKey}) filter (where ${visitorActivities.lastSeenAt} >= ${activeCutoff})::int`,
      activeAuthenticatedNow: sql<number>`count(distinct ${visitorActivities.visitorKey}) filter (where ${visitorActivities.lastSeenAt} >= ${activeCutoff} and ${visitorActivities.userId} is not null)::int`,
      activeLast5Minutes: sql<number>`count(distinct ${visitorActivities.visitorKey}) filter (where ${visitorActivities.lastSeenAt} >= ${fiveMinCutoff})::int`,
    })
    .from(visitorActivities)
    .where(gte(visitorActivities.lastSeenAt, fiveMinCutoff));

  const activeNow = live?.activeNow ?? 0;
  const activeAuthenticatedNow = live?.activeAuthenticatedNow ?? 0;

  return {
    activeWindowMinutes,
    activeNow,
    activeAuthenticatedNow,
    activeGuestsNow: Math.max(0, activeNow - activeAuthenticatedNow),
    activeLast5Minutes: live?.activeLast5Minutes ?? 0,
  };
};

const resolveAnalyticsRange = (
  period: TVisitorAnalyticsPeriod,
  dateStr?: string,
  startDateStr?: string,
  endDateStr?: string,
): { rangeStart: Date; rangeEnd: Date; truncUnit: "hour" | "day" | "month" } => {
  if (startDateStr && endDateStr) {
    const rangeStart = new Date(`${startDateStr}T00:00:00.000Z`);
    const rangeEnd = new Date(`${endDateStr}T23:59:59.999Z`);
    const truncUnit =
      period === "hourly" ? "hour" : period === "yearly" ? "month" : "day";
    return { rangeStart, rangeEnd, truncUnit };
  }

  const anchor = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();

  if (period === "hourly") {
    const rangeStart = new Date(anchor);
    rangeStart.setUTCHours(0, 0, 0, 0);
    const rangeEnd = new Date(anchor);
    rangeEnd.setUTCHours(23, 59, 59, 999);
    return { rangeStart, rangeEnd, truncUnit: "hour" };
  }

  if (period === "weekly") {
    const rangeEnd = new Date(anchor);
    rangeEnd.setUTCHours(23, 59, 59, 999);
    const rangeStart = new Date(rangeEnd);
    rangeStart.setUTCDate(rangeStart.getUTCDate() - 6);
    rangeStart.setUTCHours(0, 0, 0, 0);
    return { rangeStart, rangeEnd, truncUnit: "day" };
  }

  if (period === "monthly") {
    const year = anchor.getUTCFullYear();
    const month = anchor.getUTCMonth();
    const rangeStart = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0));
    const rangeEnd = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
    return { rangeStart, rangeEnd, truncUnit: "day" };
  }

  // yearly
  const year = anchor.getUTCFullYear();
  const rangeStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const rangeEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
  return { rangeStart, rangeEnd, truncUnit: "month" };
};

const getVisitorAnalytics = async (query: TGetVisitorAnalyticsQuery) => {
  const { rangeStart, rangeEnd, truncUnit } = resolveAnalyticsRange(
    query.period,
    query.date,
    query.startDate,
    query.endDate,
  );

  const truncExpr =
    truncUnit === "hour"
      ? sql`date_trunc('hour', ${visitorActivities.bucketHour})`
      : truncUnit === "day"
        ? sql`date_trunc('day', ${visitorActivities.bucketHour})`
        : sql`date_trunc('month', ${visitorActivities.bucketHour})`;

  const whereRange = and(
    gte(visitorActivities.bucketHour, rangeStart),
    lte(visitorActivities.bucketHour, rangeEnd),
  );

  const [live, summaryRows, breakdownRows] = await Promise.all([
    getLiveVisitorSummary(query.activeWindowMinutes),
    db
      .select({
        totalUniqueVisitors: sql<number>`count(distinct ${visitorActivities.visitorKey})::int`,
        totalAuthenticatedVisitors: sql<number>`count(distinct ${visitorActivities.visitorKey}) filter (where ${visitorActivities.userId} is not null)::int`,
        totalHits: sql<number>`coalesce(sum(${visitorActivities.hitCount}), 0)::int`,
      })
      .from(visitorActivities)
      .where(whereRange),
    db
      .select({
        bucket: sql<string>`to_char(${truncExpr} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`,
        uniqueVisitors: sql<number>`count(distinct ${visitorActivities.visitorKey})::int`,
        authenticatedVisitors: sql<number>`count(distinct ${visitorActivities.visitorKey}) filter (where ${visitorActivities.userId} is not null)::int`,
        totalHits: sql<number>`coalesce(sum(${visitorActivities.hitCount}), 0)::int`,
      })
      .from(visitorActivities)
      .where(whereRange)
      .groupBy(truncExpr)
      .orderBy(truncExpr),
  ]);

  const summaryRow = summaryRows[0];
  const totalUniqueVisitors = summaryRow?.totalUniqueVisitors ?? 0;
  const totalAuthenticatedVisitors =
    summaryRow?.totalAuthenticatedVisitors ?? 0;

  return {
    live,
    summary: {
      period: query.period,
      rangeStart,
      rangeEnd,
      totalUniqueVisitors,
      totalAuthenticatedVisitors,
      totalGuestVisitors: Math.max(
        0,
        totalUniqueVisitors - totalAuthenticatedVisitors,
      ),
      totalHits: summaryRow?.totalHits ?? 0,
    },
    breakdown: breakdownRows.map((row) => ({
      bucket: row.bucket,
      uniqueVisitors: row.uniqueVisitors,
      authenticatedVisitors: row.authenticatedVisitors,
      guestVisitors: Math.max(
        0,
        row.uniqueVisitors - row.authenticatedVisitors,
      ),
      totalHits: row.totalHits,
    })),
  };
};

export const analyticsServices = {
  recordHeartbeat,
  getLiveVisitorSummary,
  getVisitorAnalytics,
};
