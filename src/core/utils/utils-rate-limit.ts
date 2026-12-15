import type { RateLimitOptions } from "@fastify/rate-limit";
import type { FastifyRequest } from "fastify";

import { env } from "./utils-env.js";

interface RateLimitParams {
  limit?: number;
  minutes?: number;
}

const rateLimit = ({ limit = 20, minutes = 5 }: RateLimitParams = {}):
  RateLimitOptions | false => {
  if (env.NODE_ENV === "test") return false;

  return {
    max: limit,
    timeWindow: minutes * 60 * 1000,
    keyGenerator: (request: FastifyRequest) => {
      const ip = request.ip ?? "unknown";
      const body = request.body as { email?: string } | undefined;
      const identifier =
        request.currentUser?.email ?? body?.email ?? request.currentUser?.id;

      return identifier ? `${ip}_${identifier}` : ip;
    },
  };
};

export default rateLimit;
