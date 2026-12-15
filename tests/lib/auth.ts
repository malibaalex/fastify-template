import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";
import request from "supertest";

import { env } from "@/core/utils/utils-env.js";
import UserServices from "@/features/user/services/index.js";
import UserUtils, { USER_MSG } from "@/features/user/utils/index.js";
import { prisma } from "./db.js";
import { ROUTES } from "./routes.js";

export const userDeps = {
  env,
  msg: USER_MSG,
  Services: UserServices,
  Utils: UserUtils,
};

export const Token = userDeps.Utils.Token;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** All Set-Cookie header lines of a response. */
export function setCookies(res: request.Response): string[] {
  const header = res.headers["set-cookie"] as string[] | string | undefined;
  if (!header) return [];
  return Array.isArray(header) ? header : [header];
}

/** The raw Set-Cookie line for one cookie, or undefined. */
export function findSetCookie(
  res: request.Response,
  name: string,
): string | undefined {
  return setCookies(res).find((line) => line.startsWith(`${name}=`));
}

/** The value of a cookie set by the response. Undefined if missing or cleared. */
export function cookieValue(
  res: request.Response,
  name: string,
): string | undefined {
  const line = findSetCookie(res, name);
  if (!line) return undefined;
  const value = line.split(";")[0].slice(name.length + 1);
  return value ? decodeURIComponent(value) : undefined;
}

/** Builds a Cookie request header from name/value pairs. */
export function cookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

/** Signs in through the real endpoint and returns the issued tokens. */
/** Signs in through the real endpoint and returns the issued tokens. */
export async function signIn(
  app: Pick<FastifyInstance, "server">,
  email: string,
  password: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const res = await request(app.server)
    .post(ROUTES.signIn)
    .send({ email, password });
  const accessToken = cookieValue(res, "access_token");
  const refreshToken = cookieValue(res, "refresh_token");

  if (!accessToken || !refreshToken) {
    throw new Error(`signIn helper failed with status ${res.status}`);
  }

  return { accessToken, refreshToken };
}

interface MakeTokenOptions {
  /** seconds; negative = already expired */
  expiresIn?: number;
  secret?: string;
}

/** Signs a JWT by hand (expired, wrong secret, ...). Payload shape: { sub }. */
export function makeToken(
  kind: "access" | "refresh",
  userId: string,
  options: MakeTokenOptions = {},
): string {
  const defaults =
    kind === "access"
      ? {
          secret: env.JWT_ACCESS_SECRET_KEY,
          expiresIn: env.JWT_ACCESS_SECRET_KEY_EXPIRES_IN,
        }
      : {
          secret: env.JWT_REFRESH_SECRET_KEY,
          expiresIn: env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN,
        };

  return jwt.sign({ sub: userId }, options.secret ?? defaults.secret, {
    expiresIn: options.expiresIn ?? defaults.expiresIn,
    jwtid: randomUUID(),
  });
}

/** Stores a raw refresh token the way the app does (hashed). */
export async function storeRefreshToken(
  userId: string,
  rawToken: string,
  expiresAt: Date = new Date(Date.now() + WEEK_MS),
) {
  return prisma.refreshToken.create({
    data: { token: Token.hashRefresh(rawToken), userId, expiresAt },
  });
}

/** True when the response expires the cookie (empty value, Expires in 1970 or Max-Age=0). */
export function isCleared(res: request.Response, name: string): boolean {
  const line = findSetCookie(res, name);
  if (!line || !line.startsWith(`${name}=`)) return false;

  const hasEmptyValue = line.startsWith(`${name}=;`);
  const expiredIn1970 = /Expires=[^;]*1970/i.test(line);
  const zeroMaxAge = /Max-Age=0\b/i.test(line);

  return hasEmptyValue && (expiredIn1970 || zeroMaxAge);
}