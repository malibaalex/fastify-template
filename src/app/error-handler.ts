import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { hasZodFastifySchemaValidationErrors } from "fastify-type-provider-zod";

import Base from "@/core/base/base.js";
import type { ResponseKey } from "@/core/utils/index.js";

class ErrorHandler extends Base {
  public readonly handler = (
    error: FastifyError,
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    let key: ResponseKey = "SERVER_ERROR";
    let message: string | undefined;

    if (hasZodFastifySchemaValidationErrors(error)) {
      key = "BAD_REQUEST";
      message = error.validation[0]?.message;
    } else if (error.statusCode === 413) {
      key = "PAYLOAD_TOO_LARGE";
    } else if (error.statusCode === 429) {
      key = "TOO_MANY_REQUESTS";
    } else if (error.statusCode && error.statusCode < 500) {
      key = "BAD_REQUEST";
    }

    if (key === "SERVER_ERROR")
      request.log.error({ err: error }, "unhandled error");
    else request.log.warn({ err: error }, "request failed");

    return this.respond(reply, key, { message });
  };
}

export default new ErrorHandler();
