import BaseService from "@/core/database/base-service.js";
import type { User } from "@/generated/prisma/client.js";

export interface FindUserByEmailInput {
  email: string;
}

class FindUserByEmailService extends BaseService<FindUserByEmailInput, User> {
  protected async transaction({
    email,
  }: FindUserByEmailInput): Promise<User | null> {
    return this.database.user.findUnique({
      where: { email },
    });
  }
}

export default FindUserByEmailService;
