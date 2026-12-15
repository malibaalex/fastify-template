import BaseService from "@/core/database/base-service.js";
import type { Prisma, User } from "@/generated/prisma/client.js";

export interface UpdateUserInput {
  id: string;
  data: Prisma.UserUpdateInput;
}

class UpdateUserService extends BaseService<UpdateUserInput, User> {
  protected async transaction({ id, data }: UpdateUserInput): Promise<User> {
    return this.database.user.update({
      where: { id },
      data,
    });
  }
}

export default UpdateUserService;
