import BaseController from "@/core/base/base-controller.js";
import { env } from "@/core/utils/index.js";
import type { FastifyReply } from "fastify";
import UserUtils, { USER_MSG } from "@/features/user/utils/index.js";
import UserServices from "@/features/user/services/index.js";
import { User } from "@/generated/prisma/client.js";

/**
 * Shared dependencies for every user controller.
 * Extend this instead of importing the repository and helpers one by one.
 */
abstract class UserBaseController extends BaseController {
  protected readonly env = env;
  protected readonly msg = USER_MSG;
  protected readonly Services = UserServices;
  protected readonly Utils = UserUtils;

  /** Signs both tokens, stores the refresh token hash and sets the cookies. */
  protected async startSession(reply: FastifyReply, user: User): Promise<void> {
    const accessToken = this.Utils.Token.signAccess({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
    });
    const refreshToken = this.Utils.Token.signRefresh({ sub: user.id });

    await this.Services.RefreshToken.Save.call({
      token: this.Utils.Token.hashRefresh(refreshToken),
      userId: user.id,
      expiresAt: new Date(
        Date.now() + this.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN * 1000,
      ),
    });

    this.Utils.Cookie.setAccessCookie(reply, accessToken);
    this.Utils.Cookie.setRefreshCookie(reply, refreshToken);
  }
}

export default UserBaseController;
