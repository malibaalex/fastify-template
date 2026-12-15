import type { FastifyReply, FastifyRequest } from "fastify";

import UserBaseController from "@/features/user/controllers/user-base-controller.js";

class RefreshUserController extends UserBaseController {
  protected async module(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const refreshToken = this.Utils.Token.extractRefresh(request);
    const payload = refreshToken
      ? this.Utils.Token.verifyRefresh(refreshToken)
      : null;

    if (!refreshToken || !payload?.sub) {
      return this.reject(reply, this.msg.INVALID_REFRESH_TOKEN);
    }

    const hashed = this.Utils.Token.hashRefresh(refreshToken);
    const stored = await this.Services.RefreshToken.FindByUserId.call({
      userId: payload.sub,
    });
    const current = stored?.find(
      (t) => t.token === hashed && t.expiresAt > new Date(),
    );

    if (!current) {
      return this.reject(reply, this.msg.SESSION_EXPIRED);
    }

    const user = await this.Services.User.FindById.call({ id: payload.sub });

    if (!user || user.status !== "ACTIVE") {
      return this.reject(reply, this.msg.USER_NOT_FOUND_OR_INACTIVE);
    }

    const newAccessToken = this.Utils.Token.signAccess({
      sub: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
    });
    const newRefreshToken = this.Utils.Token.signRefresh({ sub: user.id });

    await this.Services.RefreshToken.Rotate.call({
      oldToken: hashed,
      token: this.Utils.Token.hashRefresh(newRefreshToken),
      userId: user.id,
      expiresAt: new Date(
        Date.now() + this.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN * 1000,
      ),
    });

    this.Utils.Cookie.setAccessCookie(reply, newAccessToken);
    this.Utils.Cookie.setRefreshCookie(reply, newRefreshToken);

    return this.respond(reply, "SUCCESS", {
      message: this.msg.SIGNED_IN,
    });
  }

  private reject(reply: FastifyReply, message: string): FastifyReply {
    this.Utils.Cookie.clearAuthCookies(reply);
    return this.respond(reply, "UNAUTHORIZED", { message });
  }
}

export default RefreshUserController;
