import type { FastifyReply, FastifyRequest } from "fastify";

import UserBaseController from "./user-base-controller.js";
import { CreateUserInput } from "@/features/user/validators/user-validators-v1.js";

class SignUpUserController extends UserBaseController {
  protected async module(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const { email, fullName, password } = request.body as CreateUserInput;

    const user = await this.Services.User.Create.call({
      email,
      fullName,
      password: await this.Utils.Password.hash(password),
    });

    if (!user) {
      return this.respond(reply, "SERVER_ERROR");
    }

    await this.startSession(reply, user);

    return this.respond(reply, "CREATED", {
      message: this.msg.SIGNED_UP,
      data: this.Utils.Mapper.toPublic(user),
    });
  }
}

export default SignUpUserController;
