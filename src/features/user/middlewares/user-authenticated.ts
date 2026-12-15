import type { FastifyReply, FastifyRequest } from "fastify";

import UserBaseMiddleware from "@/features/user/middlewares/user-base-middleware.js";

class AuthenticatedUser extends UserBaseMiddleware {
  protected async middleware(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | void> {
    const extracted = this.Utils.Token.extractAccess(request);

    if (!extracted) {
      return this.respond(reply, "UNAUTHORIZED", {
        message: this.msg.AUTHENTICATION_REQUIRED,
      });
    }

    const decoded = this.Utils.Token.verifyAccess(extracted.token);

    if (!decoded?.sub) {
      return this.respond(reply, "UNAUTHORIZED", {
        message: this.msg.INVALID_ACCESS_TOKEN,
      });
    }

    // Reload from the database: the token is a snapshot from login time
    const user = await this.Services.User.FindById.call({
      id: decoded.sub,
    });

    if (!user || user.status !== "ACTIVE") {
      return this.respond(reply, "UNAUTHORIZED", {
        message: this.msg.USER_NOT_FOUND_OR_INACTIVE,
      });
    }

    request.currentUser = user;
  }
}

export default AuthenticatedUser;
