import pino from "pino";
import { env } from "./utils-env.js";

const isTest = env.NODE_ENV === "test";
const isDev = env.NODE_ENV === "development";
const level = isTest ? "silent" : (env.LOG_LEVEL ?? (isDev ? "debug" : "info"));

const logger = pino(
  {
    level,
    timestamp: pino.stdTimeFunctions.isoTime,

    hooks: {
      logMethod(args, method) {
        const message =
          typeof args[0] === "string"
            ? args[0]
            : typeof args[1] === "string"
              ? args[1]
              : "";

        if (message.startsWith("Server listening at ")) {
          return;
        }

        method.apply(this, args as Parameters<typeof method>);
      },
    },

    // Fastify only adds its own req/res serializers when it builds the logger itself.
    // With `loggerInstance` they must be defined here. These log the minimum:
    // no headers, no cookies, no body.
    serializers: {
      req: (request: { method?: string; url?: string; ip?: string }) => ({
        method: request.method,
        url: request.url,
        remoteAddress: request.ip,
      }),
      res: (reply: { statusCode?: number }) => ({
        statusCode: reply.statusCode,
      }),
      err: pino.stdSerializers.err,
    },

    // Defense in depth, in case someone logs headers or a body by hand.
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
        "*.password",
        "*.token",
        "*.accessToken",
        "*.refreshToken",
      ],
      censor: "[redacted]",
    },
  },
  // Production and CI write JSON to stdout (pino's default). Only development uses pretty output.
  isDev
    ? pino.transport({
        target: "pino-pretty",
        options: { colorize: true, ignore: "pid,hostname" },
      })
    : undefined,
);

export default logger;
