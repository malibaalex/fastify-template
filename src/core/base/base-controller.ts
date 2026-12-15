import type { FastifyReply, FastifyRequest } from "fastify";

import Base from "./base.js";

abstract class BaseController extends Base {
  protected abstract module(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply>;

  // Arrow property: Fastify rebinds `this` on normal methods.
  public readonly execute = (request: FastifyRequest, reply: FastifyReply) =>
    this.module(request, reply);
}

export default BaseController;
