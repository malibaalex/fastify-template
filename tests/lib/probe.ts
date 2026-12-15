import cookie from "@fastify/cookie";
import Fastify, {
  type FastifyReply,
  type FastifyRequest,
  type preHandlerHookHandler,
} from "fastify";
import { vi } from "vitest";

import errorHandler from "@/app/error-handler.js";
import { env } from "@/core/utils/index.js";

export type ProbeHttpMethod = "get" | "post";

export type ProbeHandler = preHandlerHookHandler;

/**
 * Tiny Fastify app with ONE preHandler in front of a probe route.
 * `reached` records whether the request got past the middleware.
 */
export async function createProbe(
  method: ProbeHttpMethod,
  middleware: ProbeHandler,
) {
  const reached = vi.fn();
  const app = Fastify();

  await app.register(cookie, {
    secret: env.COOKIE_SECRET,
  });

  app.setErrorHandler(errorHandler.handler);

  app[method](
    "/probe",
    { preHandler: [middleware] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      reached();
      return reply.status(200).send({
        userId: request.currentUser?.id ?? null,
        status: request.currentUser?.status ?? null,
        profileId: request.currentUser?.userProfile?.id ?? null,
      });
    },
  );

  await app.ready();

  return {
    app,
    server: app.server,
    reached,
    close: () => app.close(),
  };
}