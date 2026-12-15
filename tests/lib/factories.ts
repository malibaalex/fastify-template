import type { User } from "@/generated/prisma/client.js";
import { userDeps } from "./auth.js";
import { prisma } from "./db.js";

export const DEFAULT_PASSWORD = "Password123!";

let counter = 0;

interface UserOverrides {
  email?: string;
  fullName?: string;
  password?: string;
  status?: User["status"];
}

/** Inserts a user directly in the DB. Returns the row and the plain password. */
export async function createUser(
  overrides: UserOverrides = {},
): Promise<{ user: User; password: string }> {
  counter += 1;
  const password = overrides.password ?? DEFAULT_PASSWORD;

  const user = await prisma.user.create({
    data: {
      email: overrides.email ?? `user${counter}@example.com`,
      fullName: overrides.fullName ?? `Test User ${counter}`,
      password: await userDeps.Utils.Password.hash(password),
      status: overrides.status ?? "ACTIVE",
    },
  });

  return { user, password };
}