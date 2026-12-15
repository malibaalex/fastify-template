# CLAUDE.md: fastify-auth-system

## Stack
Fastify 5 · Node 24 · TypeScript 6 (strict) · pnpm · Zod 4 (`fastify-type-provider-zod`) ·
Prisma 7 (PostgreSQL, `@prisma/adapter-pg`) · pino · Vitest 5 + Supertest.
Update these versions here when `package.json` changes.

## Commands
pnpm dev · pnpm check (lint + format:check + typecheck) · pnpm test · pnpm build · pnpm start
pnpm prisma:generate · pnpm prisma:migrate · pnpm prisma:deploy 

## This is Fastify, not Express
Never write `app.use`, `next()`, `req`/`res`, `res.json`, `cookie-parser`, `express-*`, or a `try/catch`
that only logs and rethrows. Use `request` and `reply`. Fastify sends thrown errors to `error-handler.ts`.

## Layout
src/
  server.ts          entry: builds App, graceful shutdown (close-with-grace)
  app/app.ts         App class: options, hooks, plugins, default routes
  app/error-handler.ts
  app/routes/        index.ts registers features under /v1; v1/<feature>-routes.ts
  core/              base/ (respond, controller, middleware), database/, utils/, validator/
  features/<name>/   controllers/ middlewares/ services/ utils/ validators/
  types/             fastify.d.ts (request.currentUser), db.d.ts, user.d.ts
URLs are /api/v1/auth/*. A request goes:
route -> rate limit -> validator -> middlewares -> controller -> service -> database

## Rules
1. `core/` never imports `features/` or `app/`. Features import `core/`. `app/` composes features.
2. Services are database queries only: one class per query, extend `BaseService`, call with `.call()`,
   expose through the folder's `index.ts`. Hashing, tokens, cookies and response shaping live in controllers.
3. Controllers extend the feature base controller and implement `module()`. Always answer with
   `this.respond(reply, KEY, { message, data })`, never `reply.send` directly.
   Pass `controller.execute` to routes: it is an arrow property, so `this` survives. Never pass a class method.
4. Middlewares extend the feature base middleware. Return `this.respond(...)` to stop the request,
   return nothing to continue. Protection goes in `preValidation` (401 before 400);
   a middleware that needs the validated body goes in `preHandler`.
5. Validation is a Zod schema in the route's `schema` (`body`, `params`, `querystring`).
   Schemas and `z.infer` types live in `features/<f>/validators/`. Shared id and pagination schemas live in
   `core/validator/`. Never read `request.body` without a schema. Cast like `request.body as CreateUserInput`.
6. Rate limits: `config: { rateLimit: rateLimit({ limit, minutes }) }` on the route. Off when `NODE_ENV=test`.
7. Config only through `env` from `@/core/utils/index.js`, never `process.env`. A new variable goes in
   `utils-env.ts`, `.env.example`, `.env.test.example`, the `ci.yml` env block and the README table.
8. Logging: `request.log` inside a request, `logger` elsewhere. Never `console`.
   Never log bodies, headers, cookies, passwords or tokens.
9. Messages come from `HTTP_MSG` and `USER_MSG`. Add a constant instead of an inline string.
10. Cookies: `@fastify/cookie` takes `maxAge` in SECONDS. The refresh cookie path is `/api/v1/auth`;
    if the URL prefix changes, change the cookie path with it.
11. Imports: `@/` is `src/`, `@tests/` is `tests/`, relative paths inside a feature, `.js` extensions.
12. File names are kebab-case and read `<feature>-<what>-<kind>.ts`. The folder gives the kind.
    Keep files near 300 lines and functions near 40.

## Adding an endpoint
Follow "Adding an endpoint" in README.md: validator schema, controller, register in `controllers/index.ts`,
route in `app/routes/v1/<feature>-routes.ts`, test in `tests/`.
A new feature copies `features/user/`, then registers its routes in `app/routes/index.ts`.

## Tests
Supertest against `app.server` and a real PostgreSQL (`postgres-test`, port 5433). No mocks.
Each endpoint test: reset the DB, create data, call the endpoint, check the response and the DB.
`global-setup.ts` refuses to run unless the database name contains `test`.

## Definition of done
`pnpm check && pnpm test && pnpm build` are green. No `process.env` outside `utils-env.ts`.
README and `.env.example` updated if config, routes or commands changed.