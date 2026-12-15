import type { FastifyReply } from "fastify";

import {
  env,
  HTTP_MSG,
  HTTP_STATUS,
  logger,
  type ResponseKey,
} from "@/core/utils/index.js";

class Base {
  protected respond(
    reply: FastifyReply,
    key: ResponseKey,
    options: { message?: string; data?: unknown } = {},
  ): FastifyReply {
    const status = HTTP_STATUS[key];

    return reply.status(status).send({
      status,
      message: options.message ?? HTTP_MSG[key],
      timestamp: new Date().toISOString(),
      requestId: reply.request.id,
      data: options.data,
    });
  }

  protected listening(port: number | boolean): string {
    const message = `App listening on port ${port}`;
    if (env.NODE_ENV !== "test") {
      logger.info(message);
    }
    return message;
  }
}

export default Base;
