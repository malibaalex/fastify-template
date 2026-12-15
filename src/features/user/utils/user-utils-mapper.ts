import type { User } from "@/generated/prisma/client.js";

// Shape of a user returned to the client. Never includes the password.
export type PublicUser = Pick<
  User,
  "id" | "email" | "fullName" | "status" | "createdAt" | "updatedAt"
>;

class UserMapper {
  toPublic(user: User): PublicUser {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}

export default UserMapper;
