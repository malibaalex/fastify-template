import BaseService from "@/core/database/base-service.js";
import type { RefreshToken } from "@/generated/prisma/client.js";

export interface FindTokenByUserIdInput {
  userId: string;
}

class FindTokenByUserIdService extends BaseService<
  FindTokenByUserIdInput,
  RefreshToken[]
> {
  protected async transaction({
    userId,
  }: FindTokenByUserIdInput): Promise<RefreshToken[]> {
    return this.database.refreshToken.findMany({
      where: { userId },
    });
  }
}

export default FindTokenByUserIdService;
