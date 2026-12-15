import type { FastifyReply, FastifyRequest } from "fastify";

import Base from "./base.js";

abstract class BaseMiddleware extends Base {
  // Respond and return the reply to stop the request. Return nothing to continue.
  protected abstract middleware(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | void>;

  public readonly handler = (request: FastifyRequest, reply: FastifyReply) =>
    this.middleware(request, reply);
}

export default BaseMiddleware;
