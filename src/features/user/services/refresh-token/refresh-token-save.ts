import BaseService from "@/core/database/base-service.js";
import type { RefreshToken } from "@/generated/prisma/client.js";

export interface SaveRefreshTokenInput {
  token: string;
  userId: string;
  expiresAt: Date;
}

class SaveRefreshTokenService extends BaseService<
  SaveRefreshTokenInput,
  RefreshToken
> {
  protected async transaction(
    data: SaveRefreshTokenInput,
  ): Promise<RefreshToken> {
    return this.database.refreshToken.create({ data });
  }
}

export default SaveRefreshTokenService;
