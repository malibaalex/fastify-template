import type { FastifyReply, FastifyRequest } from "fastify";

import UserBaseController from "@/features/user/controllers/user-base-controller.js";
import { SignInInput } from "@/features/user/validators/user-validators-v1.js";

class SignInUserController extends UserBaseController {
  protected async module(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const { email, password } = request.body as SignInInput;

    const user = await this.Services.User.FindByEmail.call({ email });

    if (!user || !(await this.Utils.Password.verify(user.password, password))) {
      return this.respond(reply, "UNAUTHORIZED", {
        message: this.msg.INVALID_CREDENTIALS,
      });
    }

    if (user.status !== "ACTIVE") {
      return this.respond(reply, "FORBIDDEN", {
        message: this.msg.ACCOUNT_INACTIVE,
      });
    }

    await this.startSession(reply, user);

    return this.respond(reply, "SUCCESS", {
      message: this.msg.SIGNED_IN,
      data: this.Utils.Mapper.toPublic(user),
    });
  }
}

export default SignInUserController;
