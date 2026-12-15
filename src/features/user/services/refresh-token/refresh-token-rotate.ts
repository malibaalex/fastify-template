import BaseService from "@/core/database/base-service.js";
import type { RefreshToken } from "@/generated/prisma/client.js";

export interface RotateRefreshTokenInput {
  oldToken: string;
  token: string;
  userId: string;
  expiresAt: Date;
}

class RotateRefreshTokenService extends BaseService<
  RotateRefreshTokenInput,
  RefreshToken
> {
  // Deletes the old token and creates the new one atomically
  protected async transaction({
    oldToken,
    token,
    userId,
    expiresAt,
  }: RotateRefreshTokenInput): Promise<RefreshToken> {
    const [, created] = await this.database.$transaction([
      this.database.refreshToken.delete({ where: { token: oldToken } }),
      this.database.refreshToken.create({ data: { token, userId, expiresAt } }),
    ]);

    return created;
  }
}

export default RotateRefreshTokenService;
