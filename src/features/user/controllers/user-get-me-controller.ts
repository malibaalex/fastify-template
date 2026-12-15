import type { FastifyReply, FastifyRequest } from "fastify";

import UserBaseController from "@/features/user/controllers/user-base-controller.js";

class GetUserMeController extends UserBaseController {
  protected async module(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const extracted = this.Utils.Token.extractAccess(request);
    const payload = extracted
      ? this.Utils.Token.verifyAccess(extracted.token)
      : null;

    if (!payload?.sub) {
      return this.respond(reply, "UNAUTHORIZED", {
        message: this.msg.INVALID_ACCESS_TOKEN,
      });
    }

    const user = await this.Services.User.FindById.call({
      id: payload.sub,
    });

    if (!user) {
      return this.respond(reply, "UNAUTHORIZED", {
        message: this.msg.USER_NOT_FOUND,
      });
    }

    return this.respond(reply, "SUCCESS", {
      data: this.Utils.Mapper.toPublic(user),
    });
  }
}

export default GetUserMeController;
