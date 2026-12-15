import type { FastifyReply, FastifyRequest } from "fastify";

import UserBaseController from "@/features/user/controllers/user-base-controller.js";

class SignUserOutController extends UserBaseController {
  protected async module(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const refreshToken = this.Utils.Token.extractRefresh(request);

    if (refreshToken) {
      await this.Services.RefreshToken.Revoke.call({
        token: this.Utils.Token.hashRefresh(refreshToken),
      });
    }

    this.Utils.Cookie.clearAuthCookies(reply);

    return this.respond(reply, "SUCCESS", {
      message: this.msg.SIGNED_OUT,
    });
  }
}

export default SignUserOutController;
