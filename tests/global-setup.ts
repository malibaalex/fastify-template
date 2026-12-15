import { execSync } from "node:child_process";

import { loadEnv } from "vite";

// Runs once in the main process (test.env does not reach it, so load env here).
export default function setup(): void {
  const env = { ...process.env, ...loadEnv("test", process.cwd(), "") };

  // Tests truncate tables: refuse to run against anything that is not a test database.
  const databaseName = new URL(env.DATABASE_URL ?? "").pathname.replace(
    /^\//,
    "",
  );
  if (!databaseName.includes("test")) {
    throw new Error(
      `Refusing to run tests: DATABASE_URL points at "${databaseName}", expected a name containing "test".\n` +
        `Check that .env.test exists and defines DATABASE_URL, and that DATABASE_URL is not exported in your shell (a real environment variable wins over .env files).`,
    );
  }

  execSync("pnpm exec prisma migrate deploy", {
    stdio: "inherit",
    env: { ...env, NODE_ENV: "test" },
  });
}
