import type { Response } from "express";

import { configs } from "@/app/configs";

export interface SetCookieOptions {
   maxAge?: number; // in milliseconds
   httpOnly?: boolean;
   secure?: boolean;
   sameSite?: "strict" | "lax" | "none";
   path?: string;
}

/**
 * Cookie options for auth cookies (refresh token).
 * Browsers drop `SameSite=None` cookies that are not `Secure`, so:
 * - production: `none` + `secure` (frontends may live on another site, HTTPS required)
 * - development: `lax` without `secure` (localhost ports count as the same site)
 */
export const authCookieOptions = (): SetCookieOptions =>
   configs.nodeEnv === "production"
      ? { httpOnly: true, secure: true, sameSite: "none" }
      : { httpOnly: true, secure: false, sameSite: "lax" };

/**
 * Sets an HTTP cookie safely
 */
export const setCookie = (
   res: Response,
   name: string,
   value: string,
   options: SetCookieOptions = {},
): void => {
   res.cookie(name, value, {
      httpOnly: options.httpOnly ?? true,
      secure: options.secure,
      sameSite: options.sameSite ?? "lax",
      maxAge: options.maxAge ?? 1000 * 60 * 60 * 24, // 1 day
      path: options.path ?? "/",
   });
};

/**
 * Clears a cookie set by `setCookie` (options must match for the browser to remove it).
 */
export const clearCookie = (
   res: Response,
   name: string,
   options: SetCookieOptions = {},
): void => {
   res.clearCookie(name, {
      httpOnly: options.httpOnly ?? true,
      secure: options.secure,
      sameSite: options.sameSite ?? "lax",
      path: options.path ?? "/",
   });
};
