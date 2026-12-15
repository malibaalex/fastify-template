import { vi } from "vitest";

// Route limits (5 sign-ups per 15 min, ...) would make integration tests order-dependent.
// The limiter itself is tested in src/core/base/rate-limit/rate-limit.test.ts.
vi.mock("@/core/base/base-rate-limit", () => ({
  default: {
    create: () => ({
      middleware: (_req: unknown, _res: unknown, next: () => void) => next(),
      destroy: () => undefined,
    }),
  },
}));