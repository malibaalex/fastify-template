import type { FastifyReply, FastifyRequest } from "fastify";

import UserBaseMiddleware from "@/features/user/middlewares/user-base-middleware.js";

class CheckExistingUserEmail extends UserBaseMiddleware {
  protected async middleware(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | void> {
    const { email } = request.body as { email: string };

    const user = await this.Services.User.FindByEmail.call({ email });

    if (user) {
      return this.respond(reply, "CONFLICT", {
        message: this.msg.EMAIL_ALREADY_EXISTS,
      });
    }
  }
}

export default CheckExistingUserEmail;
