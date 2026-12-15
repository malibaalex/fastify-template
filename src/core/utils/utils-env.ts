import "dotenv/config";
import z from "zod";

const secret = z.string().min(32, "must be at least 32 characters");

const envSchema = z
  .object({
    APP_URL: z.url(),

    // Server
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().min(0).max(65535).default(4001),
    // Reverse-proxy hops in front of the app (0 = none, 1 = one load balancer).
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    // Comma-separated allowlist. Empty = no cross-origin access.
    CORS_ORIGINS: z
      .string()
      .default("")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter(Boolean),
      ),

    // Logging
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .optional(),

    // Database
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

    // JWT
    JWT_ACCESS_SECRET_KEY: secret,
    JWT_ACCESS_SECRET_KEY_EXPIRES_IN: z.coerce.number().default(900),
    JWT_REFRESH_SECRET_KEY: secret,
    JWT_REFRESH_SECRET_KEY_EXPIRES_IN: z.coerce.number().default(604800),

    // Cookie
    COOKIE_SECRET: secret,
  })
  .refine((e) => e.JWT_ACCESS_SECRET_KEY !== e.JWT_REFRESH_SECRET_KEY, {
    path: ["JWT_REFRESH_SECRET_KEY"],
    message: "must differ from JWT_ACCESS_SECRET_KEY",
  })
  .refine(
    (e) =>
      e.NODE_ENV !== "production" ||
      ![
        e.JWT_ACCESS_SECRET_KEY,
        e.JWT_REFRESH_SECRET_KEY,
        e.COOKIE_SECRET,
      ].some((s) => s.startsWith("change-me")),
    { message: "Replace the placeholder secrets before running in production" },
  );

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", z.flattenError(parsed.error));
  throw new Error("Invalid environment variables");
}

/**
 * Exports the validated and strictly typed environment object.
 * Provides type-safe access to configuration across the entire backend.
 */
export const env = parsed.data;

export type Env = typeof env;
