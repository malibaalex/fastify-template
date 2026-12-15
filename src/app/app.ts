import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, {
  type FastifyInstance,
  type FastifyPluginAsync,
  type RawServerDefault,
} from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";

import errorHandler from "@/app/error-handler.js";
import Base from "@/core/base/base.js";
import { env, HTTP_MSG, logger } from "@/core/utils/index.js";

export type AppFastifyInstance = FastifyInstance<
  RawServerDefault,
  IncomingMessage,
  ServerResponse<IncomingMessage>,
  typeof logger,
  ZodTypeProvider
>;

function resolveTrustProxy(
  value: unknown,
): string | boolean | string[] | undefined {
  if (typeof value === "boolean" || typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "number") {
    return value > 0;
  }
  return undefined;
}

class App extends Base {
  public readonly instance: AppFastifyInstance;
  private readonly routes?: FastifyPluginAsync[];
  private initialized = false;

  constructor(routes?: FastifyPluginAsync[]) {
    super();

    this.routes = routes;

    this.instance = Fastify({
      loggerInstance: logger,
      trustProxy: resolveTrustProxy(
        env.TRUST_PROXY > 0 ? env.TRUST_PROXY : false,
      ),
      bodyLimit: 100 * 1024, // 100kb
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      genReqId: (_req) => randomUUID(),
    }).withTypeProvider<ZodTypeProvider>();

    this.instance.setValidatorCompiler(validatorCompiler);
    this.instance.setSerializerCompiler(serializerCompiler);

    this.initHooks();
    this.initDefaultRoutes();

    this.instance.setErrorHandler(errorHandler.handler);
    this.instance.setNotFoundHandler((_request, reply) =>
      this.respond(reply, "NOT_FOUND", { message: HTTP_MSG.INVALID_ROUTE }),
    );
  }

  public async init(): Promise<this> {
    if (this.initialized) {
      return this;
    }

    await this.initPlugins();

    if (this.routes?.length) {
      await this.initRoutes(this.routes);
    }

    this.initialized = true;
    return this;
  }

  private initHooks(): void {
    this.instance.addHook("onRequest", async (request, reply) => {
      reply.header("x-request-id", request.id);
    });
  }

  private async initPlugins(): Promise<void> {
    await this.instance.register(helmet);

    await this.instance.register(cors, {
      origin: env.CORS_ORIGINS,
      credentials: true,
    });

    await this.instance.register(cookie, {
      secret: env.COOKIE_SECRET,
    });

    await this.instance.register(rateLimit, {
      global: false,
      hook: "preValidation",
    });
  }

  private initDefaultRoutes(): void {
    this.instance.get("/", (_request, reply) =>
      this.respond(reply, "SUCCESS", {
        message: HTTP_MSG.WELCOME,
        data: { status: "ok" },
      }),
    );

    this.instance.route({
      method: ["POST", "PUT", "PATCH", "DELETE"],
      url: "/",
      handler: (_request, reply) => this.respond(reply, "METHOD_NOT_ALLOWED"),
    });

    // Liveness probe: no auth, no rate limit, no database call.
    this.instance.get("/health", (_request, reply) =>
      this.respond(reply, "SUCCESS", { data: { status: "ok" } }),
    );
  }

  private async initRoutes(routes: FastifyPluginAsync[]): Promise<void> {
    for (const plugin of routes) {
      await this.instance.register(plugin, { prefix: "/api" });
    }
  }

  public async ready(): Promise<AppFastifyInstance> {
    await this.init();
    await this.instance.ready();
    return this.instance;
  }

  public async close(): Promise<void> {
    await this.instance.close();
  }

  public async listen(): Promise<AppFastifyInstance> {
    try {
      await this.init();
      await this.instance.listen({ port: env.PORT, host: "0.0.0.0" });
      this.listening(env.PORT);
      return this.instance;
    } catch (error) {
      logger.fatal({ err: error }, "server failed to start");
      process.exit(1);
    }
  }
}

export default App;
