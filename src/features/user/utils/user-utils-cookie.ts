import type { CookieSerializeOptions } from "@fastify/cookie";
import type { FastifyReply } from "fastify";

import { env } from "@/core/utils/utils-env.js";

export interface CookieUtilsOptions {
  accessPath?: string;
  refreshPath?: string;
}

class CookieUtils {
  private readonly accessOptions: CookieSerializeOptions;
  private readonly refreshOptions: CookieSerializeOptions;

  constructor(options?: CookieUtilsOptions) {
    const base: CookieSerializeOptions = {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "strict",
    };
    this.accessOptions = {
      ...base,
      path: options?.accessPath ?? "/api",
    };
    this.refreshOptions = {
      ...base,
      path: options?.refreshPath ?? "/api/v1/auth",
    };
  }

  /** Sets the access token HTTP-only cookie on the response (maxAge in seconds). */
  setAccessCookie(reply: FastifyReply, token: string): void {
    reply.setCookie("access_token", token, {
      ...this.accessOptions,
      maxAge: env.JWT_ACCESS_SECRET_KEY_EXPIRES_IN,
    });
  }

  /** Sets the refresh token HTTP-only cookie on the response (maxAge in seconds). */
  setRefreshCookie(reply: FastifyReply, token: string): void {
    reply.setCookie("refresh_token", token, {
      ...this.refreshOptions,
      maxAge: env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN,
    });
  }

  /**
   * Clears both access and refresh authentication cookies from the response.
   * Uses the predefined access and refresh options to ensure proper path matching.
   */
  clearAuthCookies(reply: FastifyReply): void {
    reply.clearCookie("access_token", this.accessOptions);
    reply.clearCookie("refresh_token", this.refreshOptions);
  }
}

export default CookieUtils;
