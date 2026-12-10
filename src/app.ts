import express, { type Application } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import helmet from "helmet";
import { getRateLimiter } from "@/app/libs";
import { configs } from "@/app/configs";
import globalErrorHandler from "@/app/middlewares/global-error-handler";
import { notFound, trackVisitor } from "@/app/middlewares";
// import { allRoutes } from "@/app/routes";
import { allRoutes } from "./app/routes";

/**
 * ====================
 *       App Setup
 * ===================
 */

const app: Application = express();

/**
 * ====================
 *      Prepare rate limiter:
 * ===================
 */

const limiter = getRateLimiter(1, 100, "Too many request");

/**
 * ====================
 *      CORS origins (CORS_ORIGINS="http://localhost:3000,http://localhost:3001"):
 * ===================
 */

const allowedOrigins = configs.corsOrigins
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// With CORS_ORIGINS unset or "*": reflect any origin outside production (dev convenience);
// in production fall back to "*", which browsers refuse for credentialed requests (safe default).
const isWildcard = allowedOrigins.length === 0 || allowedOrigins.includes("*");
const corsOrigin: boolean | string | string[] = isWildcard
  ? configs.nodeEnv === "production"
    ? "*"
    : true
  : allowedOrigins;

/**
 * ====================
 * Configure Application Level Middleware:
 * ===================
 */

app.use(
  morgan(":method :url :status :res[content-length] - :response-time ms"),
);
app.use(helmet());
app.use(express.json({ type: "application/json" }));
app.use(cookieParser());
app.use(
  cors({
    // Browsers reject `*` together with credentials, so echo back only the configured origins.
    origin: corsOrigin,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-visitor-id", "x-session-token"],
  }),
);

app.use(trackVisitor);

/**
 * ====================
 *   Routes
 * ===================
 */

app.get("/", (req, res) => {
  res.json({
    message: "Server is running now.",
  });
});

app.get("/api/v1", (req, res) => {
  res.json({
    message: "Version 1 port also healthy now.",
  });
});

app.use("/api/v1", allRoutes);

app.use(globalErrorHandler);

app.use(notFound);

export default app;
