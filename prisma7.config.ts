import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

// dotenv never overrides a variable that is already set, so the first file
// listed that defines DATABASE_URL wins.
// NODE_ENV=test reads only the test files: no fallback to .env, so a missing
// DATABASE_URL fails loudly instead of silently hitting the dev database.
const envFiles =
  process.env.NODE_ENV === "test" ? [".env.test.local", ".env.test"] : [".env"];

dotenv.config({ path: envFiles, quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
