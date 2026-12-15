import BaseService from "@/core/database/base-service.js";
import type { Prisma } from "@/generated/prisma/client.js";

export interface RevokeTokenInput {
  token: string;
}

class RevokeTokenService extends BaseService<
  RevokeTokenInput,
  Prisma.BatchPayload
> {
  protected async transaction({
    token,
  }: RevokeTokenInput): Promise<Prisma.BatchPayload> {
    return this.database.refreshToken.deleteMany({
      where: { token },
    });
  }
}

export default RevokeTokenService;
