import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  resolve: {
    tsconfigPaths: true,
  },

  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],

    // every test file shares one Postgres database
    fileParallelism: false,

    // undo vi.spyOn() between tests
    restoreMocks: true,

    // runs once: applies migrations to the test database
    globalSetup: ["./tests/global-setup.ts"],
    // runs before every test file: disables rate limiting
    setupFiles: ["./tests/setup.ts"],

    // "" prefix = expose ALL variables, not just VITE_*.
    // Loads .env, .env.local, .env.test, .env.test.local (later files win),
    // and real process.env values (e.g. CI) win over every file.
    env: loadEnv(mode, process.cwd(), ""),
  },
}));
