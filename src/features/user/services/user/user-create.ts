import BaseService from "@/core/database/base-service.js";
import type { Prisma, User } from "@/generated/prisma/client.js";

class CreateUserService extends BaseService<Prisma.UserCreateInput, User> {
  protected async transaction(data: Prisma.UserCreateInput): Promise<User> {
    return this.database.user.create({ data });
  }
}

export default CreateUserService;
