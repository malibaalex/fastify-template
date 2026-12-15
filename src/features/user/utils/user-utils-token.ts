import { createHash, randomUUID } from "crypto";
import type { FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";

import { env } from "@/core/utils/utils-env.js";
import type {
  AccessPayload,
  JwtPayload,
  RefreshPayload,
  VerifiedRefreshPayload,
} from "@/types/user.js";

export type ExtractResult = { token: string; source: "cookie" | "header" };

class TokenUtils {
  /**
   * Generates a signed access token JWT with top-level user claims.
   */
  signAccess(payload: AccessPayload): string {
    return jwt.sign(payload, env.JWT_ACCESS_SECRET_KEY, {
      expiresIn: env.JWT_ACCESS_SECRET_KEY_EXPIRES_IN,
    });
  }

  /**
   * Generates a signed refresh token JWT including a unique token ID using the refresh secret.
   */
  signRefresh(payload: RefreshPayload): string {
    return jwt.sign(payload, env.JWT_REFRESH_SECRET_KEY, {
      expiresIn: env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN,
      jwtid: randomUUID(), // guarantees a unique token even within the same second
    });
  }

  /**
   * Verifies an access token string using the access secret and returns the decoded payload.
   * Returns null if verification fails or the token is invalid.
   */
  verifyAccess(token: string): JwtPayload | null {
    return this.verify<JwtPayload>(token, env.JWT_ACCESS_SECRET_KEY);
  }

  /**
   * Verifies a refresh token string using the refresh secret and returns the decoded payload.
   * Returns null if verification fails or the token is invalid.
   */
  verifyRefresh(token: string): VerifiedRefreshPayload | null {
    return this.verify<VerifiedRefreshPayload>(
      token,
      env.JWT_REFRESH_SECRET_KEY,
    );
  }

  /**
   * Extracts an access token from request cookies or the Authorization header.
   * Returns the token string alongside its source type, or null if neither is found.
   */
  extractAccess(request: FastifyRequest): ExtractResult | null {
    const fromCookie = (request.cookies as Record<string, unknown> | undefined)
      ?.access_token;
    if (typeof fromCookie === "string" && fromCookie.length > 0) {
      return { token: fromCookie, source: "cookie" };
    }

    const authorization = request.headers.authorization ?? "";
    if (authorization.startsWith("Bearer ")) {
      const token = authorization.slice(7).trim();
      if (token.length > 0) {
        return { token, source: "header" };
      }
    }

    return null;
  }

  /**
   * Extracts a refresh token string from request cookies.
   * Returns null if the cookie is missing or not a string.
   */
  extractRefresh(request: FastifyRequest): string | null {
    const fromCookie = (request.cookies as Record<string, unknown> | undefined)
      ?.refresh_token;
    return typeof fromCookie === "string" && fromCookie.length > 0
      ? fromCookie
      : null;
  }

  /**
   * Helper method to verify a JWT string against a specified secret key.
   * Catches verification exceptions and returns null on failure.
   */
  private verify<T>(token: string, secret: string): T | null {
    try {
      const decoded = jwt.verify(token, secret);
      if (!decoded || typeof decoded === "string") return null;
      return decoded as unknown as T;
    } catch {
      return null;
    }
  }

  /**
   * Generates a SHA-256 hash of a refresh token for secure database storage.
   */
  hashRefresh(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}

export default TokenUtils;
