import BaseService from "@/core/database/base-service.js";
import type { Prisma } from "@/generated/prisma/client.js";

export interface FindUserByIdInput {
  id: string;
}

export type UserWithProfile = Prisma.UserGetPayload<{
  include: { userProfile: true };
}>;

class FindUserByIdService extends BaseService<
  FindUserByIdInput,
  UserWithProfile
> {
  protected async transaction({
    id,
  }: FindUserByIdInput): Promise<UserWithProfile | null> {
    return this.database.user.findUnique({
      where: { id },
      include: { userProfile: true },
    });
  }
}

export default FindUserByIdService;
