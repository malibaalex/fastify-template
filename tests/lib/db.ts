import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client.js";

// Separate client for arranging and asserting data; the app uses its own.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// CASCADE also clears user_profiles and refresh_tokens
export async function resetDb(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "users" RESTART IDENTITY CASCADE`,
  );
}

export async function closeDb(): Promise<void> {
  await prisma.$disconnect();
}
