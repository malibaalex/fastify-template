# fastify-auth-system

A Fastify 5 + TypeScript + Prisma (PostgreSQL) template with cookie-based JWT authentication.
Clone it, run it, and copy the `features/user/` folder for every new feature.
It uses the same architecture as the Express version of this template, so you can move between them.

**What you get:** sign-up, sign-in, refresh-token rotation, logout and "me" endpoints · Zod validation ·
rate limiting · security headers, CORS allowlist, structured logs and graceful shutdown ·
a Vitest + Supertest test suite that runs against a real database · GitHub Actions CI.

**Contents:**
[Requirements](#requirements) ·
[Quick start](#quick-start) ·
[Environment](#environment) ·
[Docker](#docker) ·
[API](#api) ·
[Security and operations](#security-and-operations) ·
[Project structure](#project-structure) ·
[Tests](#tests) ·
[CI](#ci) ·
[Adding an endpoint](#adding-an-endpoint) ·
[Adding a whole new feature](#adding-a-whole-new-feature-new-table) ·
[Scripts](#scripts) ·
[Not included](#not-included) ·
[Express vs Fastify](#express-vs-fastify)

## Requirements

- Node.js 24 or newer
- pnpm
- Docker (runs PostgreSQL for you)

## Quick start

```bash
pnpm install
cp .env.example .env              # values are listed in "Environment" below
docker compose up -d postgres     # start the dev database
pnpm prisma:generate              # generate the Prisma client
pnpm prisma:migrate               # create the tables
pnpm dev                          # start the server (auto-reloads)
```

Check that it works (the default port is `4001`):

```bash
curl http://localhost:4001/health

curl -c cookies.txt -b cookies.txt -X POST http://localhost:4001/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"me@example.com","fullName":"Me","password":"Password123!"}'

curl -b cookies.txt http://localhost:4001/api/v1/auth/me
curl -c cookies.txt -b cookies.txt -X POST http://localhost:4001/api/v1/auth/refresh
```

## Environment

All variables are read and validated in one place: `src/core/utils/utils-env.ts`.
The app refuses to start if one is missing or invalid. Copy `.env.example` to `.env`.

| Variable                            | Default  | Notes                                                                                                        |
| ----------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`                          | development | `development`, `test` or `production`                                                                     |
| `PORT`                              | 4001     | `0` picks a free port                                                                                        |
| `APP_URL`                           | required | Public URL of the API                                                                                        |
| `TRUST_PROXY`                       | 0        | Number of reverse-proxy hops in front of the app. Use `1` behind one load balancer, otherwise rate limits see the proxy's IP |
| `CORS_ORIGINS`                      | empty    | Comma-separated browser origins allowed to call the API. Empty means same-origin only                        |
| `LOG_LEVEL`                         | auto     | `fatal` … `trace`, `silent`. Default: `debug` in development, `info` otherwise                               |
| `DATABASE_URL`                      | required | PostgreSQL connection string                                                                                 |
| `JWT_ACCESS_SECRET_KEY`             | required | At least 32 characters                                                                                       |
| `JWT_ACCESS_SECRET_KEY_EXPIRES_IN`  | 900      | Seconds (15 minutes)                                                                                         |
| `JWT_REFRESH_SECRET_KEY`            | required | At least 32 characters, **different** from the access secret                                                 |
| `JWT_REFRESH_SECRET_KEY_EXPIRES_IN` | 604800   | Seconds (7 days)                                                                                             |
| `COOKIE_SECRET`                     | required | At least 32 characters                                                                                       |

Generate secrets with `openssl rand -base64 48`.
In production the app refuses to start while a secret still starts with `change-me`.
`POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` are only used by `docker-compose.yml`.

## Docker

`docker-compose.yml` starts **two** PostgreSQL databases so the tests can never touch your dev data:

| Service         | Port   | Database                 | Data kept?       |
| --------------- | ------ | ------------------------ | ---------------- |
| `postgres`      | `5432` | `template_database`      | yes (`pgdata`)   |
| `postgres-test` | `5433` | `template_database_test` | no, starts empty |

```bash
docker compose up -d postgres          # dev
docker compose up -d postgres-test     # tests
docker compose down                    # stop everything (dev data is kept)
docker compose down -v                 # stop and also delete dev data
```

## API

Auth routes live under `/api/v1/auth`. Every response has the same shape, and `requestId`
matches the `x-request-id` response header and the id in the server logs:

```json
{ "status": 200, "message": "success", "timestamp": "2026-01-01T00:00:00.000Z", "requestId": "5c1f…", "data": {} }
```

| Method | Path       | Needs                   | Rate limit | Success | Errors             |
| ------ | ---------- | ----------------------- | ---------- | ------- | ------------------ |
| GET    | `/`        | nothing                 | none       | 200     | 405 (other methods) |
| GET    | `/health`  | nothing                 | none       | 200     |                    |
| POST   | `/signup`  | nothing                 | 5 / 15 min | 201     | 400, 409, 429      |
| POST   | `/signin`  | nothing                 | 5 / 15 min | 200     | 400, 401, 403, 429 |
| POST   | `/refresh` | refresh cookie          | 20 / 5 min | 200     | 401, 429           |
| POST   | `/signout` | nothing                 | none       | 200     |                    |
| GET    | `/me`      | access cookie or Bearer | none       | 200     | 401                |

(`/signup` to `/me` are mounted under `/api/v1/auth`.) A failed Zod validation returns `400` with the
first issue as the message. Malformed JSON returns `400` and a body over 100 kb returns `413`.

How auth works:

- Sign-up and sign-in set two HttpOnly, `SameSite=Strict` cookies: `access_token` (path `/api`)
  and `refresh_token` (path `/api/v1/auth`). Both are `Secure` in production.
  `/me` also accepts `Authorization: Bearer <access token>`.
- `refresh` swaps the refresh token for a new one each time, so an old token stops working.
  Refresh tokens are stored hashed in the database, one row per session.
- Every protected request re-reads the user from the database, so a suspended user loses access at once.
- Only `ACTIVE` users can sign in. Wrong password and unknown email give the same 401.
- The password hash is never returned: responses go through the user mapper (`user-utils-mapper.ts`).
- Rate limits are counted per IP (plus the email in the body when there is one) and kept in memory.
  Over the limit you get `429` and a `Retry-After` header. They are switched off when `NODE_ENV=test`.

## Security and operations

What `src/app/app.ts` and `src/server.ts` set up:

1. **Fastify options:** `trustProxy` from `TRUST_PROXY`, `bodyLimit` of 100 kb, a UUID request id,
   and the pino logger from `core/utils/utils-logger.ts`.
2. **Hooks:** an `onRequest` hook puts the request id in the `x-request-id` header.
3. **Plugins:** `helmet` (security headers), `cors` (allowlist from `CORS_ORIGINS`, with credentials),
   `cookie` (signed with `COOKIE_SECRET`) and `rate-limit` (off by default, each route opts in).
4. **Routes:** `/`, `/health`, then every feature under `/api` (see `src/app/routes/index.ts`).
5. **Errors:** one error handler (`src/app/error-handler.ts`) and a not-found handler.

Logging goes to stdout: JSON in production, pretty output in development. A request logs only
method, URL, client IP and status. Cookies, `Authorization`, `Set-Cookie`, passwords and tokens are
redacted. The error handler logs every unexpected error with the request id and always answers
`500 server error`: the message and stack trace never reach the client.

On `SIGTERM`, `SIGINT`, an uncaught exception or an unhandled rejection, `close-with-grace` stops
accepting connections, waits for requests in flight, closes the app and disconnects Prisma.
After 10 seconds it exits anyway.

The body limit (100 kb) and the shutdown delay (10 s) are constants in `app.ts` and `server.ts`.

## Project structure

```
src/
├── server.ts                  # entry point: build the app, graceful shutdown
├── app/
│   ├── app.ts                 # App class: Fastify options, hooks, plugins, default routes
│   ├── error-handler.ts       # logs errors and maps them to responses
│   └── routes/
│       ├── index.ts           # registers every feature's routes under /v1
│       └── v1/user-routes.ts  # route definitions of the user feature
├── core/                      # shared code, knows nothing about features
│   ├── base/                  # base classes: Base (respond), controller, middleware
│   ├── database/              # Prisma client + base service
│   ├── utils/                 # env, logger, constants, rate-limit helper
│   └── validator/             # shared Zod schemas (id params, pagination query)
├── features/
│   └── user/                  # everything about users and auth lives here
│       ├── controllers/       # feature base controller + one controller per endpoint
│       ├── middlewares/       # feature base middleware, authenticated user, email check
│       ├── services/          # one class per database query (user/, refresh-token/)
│       ├── utils/             # cookie, password, token, mapper, constants
│       └── validators/        # Zod schemas and input types
└── types/                     # fastify.d.ts (request.currentUser), db.d.ts, user.d.ts
prisma/                        # schema + migrations
tests/                         # see "Tests"
```

A request travels through these layers, in this order:

```
route -> rate limit -> validator (Zod schema) -> middlewares -> controller -> service -> database
```

Rules the code follows:

- **A feature is one folder** (plus its route file in `app/routes/v1/`).
  Adding an endpoint touches `features/<name>/` and one route file.
- `core/` never imports from `features/` or `app/`. Features import from `core/`.
- **Services only talk to the database.** Hashing, tokens, cookies and response shaping happen in controllers.
- **Controllers and middlewares have no `try/catch`.** Fastify sends a thrown error to the error handler.
- Every folder exposes its classes through `index.ts` (`UserControllers.SignUp`, `Services.User.Create.call(...)`).
- The folder gives the kind, the file name starts with the feature: `controllers/user-signin-controller.ts`,
  `services/user/user-find-by-email.ts`, `middlewares/user-authenticated.ts`.
- `@/` in imports means `src/`, `@tests/` means `tests/`.

## Tests

The tests send real HTTP requests to the real app (Supertest) and check the real database.
Nothing is mocked. Rate limiting is switched off by the app itself when `NODE_ENV=test`.

### Run them

```bash
docker compose up -d postgres-test     # the test database
cp .env.test.example .env.test         # test settings
pnpm test
```

Run a single file with `pnpm vitest run tests/auth/signin.test.ts`.

### How it is set up

| File                    | What it does                                                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `.env.test`             | Settings for tests. Same variables as `.env`, but `DATABASE_URL` points to the test database (port `5433`).                            |
| `vitest.config.ts`      | Loads `.env.test` into the tests and runs test files one after another (they share one database).                                      |
| `tests/global-setup.ts` | Runs **once** before everything. Stops with an error unless the database name contains `test`, then applies the migrations.             |
| `tests/lib/app.ts`      | Builds the real app with `new App(routes).ready()` and exports `app`, `server` and `closeApp()`.                                       |

The `.env` file is never read during tests, so the dev database is safe.

### What is in `tests/`

```
tests/
├── global-setup.ts        # once: safety check + migrations
├── app.test.ts            # welcome route, 404, 405
├── auth/                  # one file per endpoint: signup, signin, refresh, signout, me
├── middlewares/           # authenticated user, existing email
└── lib/                   # helpers shared by the tests
```

The helpers in `tests/lib/`:

| File           | Use it to                                                                                |
| -------------- | ---------------------------------------------------------------------------------------- |
| `app.ts`       | Get the Fastify app (`app.server` is what Supertest needs) and close it                  |
| `routes.ts`    | Keep every URL in one place (`ROUTES.signIn`, ...)                                       |
| `db.ts`        | `resetDb()` empties the tables, `closeDb()` disconnects, `prisma` reads the data         |
| `factories.ts` | `createUser()` inserts a ready-to-use user                                               |
| `auth.ts`      | Cookie helpers and `userDeps` (the real helpers, services and messages the app uses)     |
| `probe.ts`     | Test one middleware alone on a tiny app                                                  |

### What a test looks like

Every endpoint test follows the same four steps: reset the database, create data, call the endpoint, check the response and the database.

```ts
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { app, closeApp } from "@tests/lib/app.js";
import { closeDb, prisma, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { ROUTES } from "@tests/lib/routes.js";

describe("POST /api/v1/auth/signin", () => {
  beforeEach(resetDb); // 1. start from empty tables
  afterAll(async () => {
    await closeApp();
    await closeDb();
  });

  it("signs in a user", async () => {
    const { user, password } = await createUser(); // 2. create data

    const res = await request(app.server) // 3. call the endpoint
      .post(ROUTES.signIn)
      .send({ email: user.email, password });

    expect(res.status).toBe(200); // 4. check the response...
    expect(await prisma.refreshToken.count()).toBe(1); // ...and the database
  });
});
```

### What is covered

- **Endpoints** (`tests/auth`): success, bad input (400), wrong credentials (401/403), duplicate email (409), token rotation and reuse, logout, cookie settings, hashed passwords and tokens, no internal error leaked on a 500, and that the password never leaks.
- **Middlewares** (`tests/middlewares`): the authenticated-user check and the existing-email check.
- **App** (`tests/app.test.ts`): welcome route, 404 and 405.
- **Not covered:** rate limiting (it is off in tests).

### If something fails

| Message                                               | Fix                                                                                                           |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `Refusing to run tests: DATABASE_URL points at "..."` | `.env.test` is missing or has the dev URL. Also check `echo $DATABASE_URL`: a shell variable wins over files. |
| `ECONNREFUSED` / cannot reach the database            | Start it: `docker compose up -d postgres-test`.                                                               |
| Every auth test returns 404                           | The URLs in `tests/lib/routes.ts` do not match the routes in `src/app/routes/`.                               |

To migrate the test database by hand: `NODE_ENV=test pnpm prisma:deploy`.

## CI

`.github/workflows/ci.yml` runs on every push and pull request to `develop`, and once a week. Three jobs run in parallel:

| Job        | What it does                                                                 |
| ---------- | ---------------------------------------------------------------------------- |
| `check`    | `pnpm check` (lint, formatting, types) and `pnpm build`                      |
| `test`     | Starts PostgreSQL, applies migrations, runs `vitest`                         |
| `security` | `pnpm audit --prod --audit-level high` (production dependencies only)        |

The workflow sets the same variables as `.env.test` in its top-level `env:` block, because CI has no `.env` files.
Before pushing, run the same checks locally: `pnpm check`, `pnpm test`, `pnpm build` and `pnpm security:check`.

## Adding an endpoint

A request goes `route -> validator -> middleware -> controller -> service`, so a new endpoint touches those places.
Example: `PATCH /api/v1/auth/me`, which lets a signed-in user change their full name.
It reuses the existing `Services.User.Update` and `userSchemas.update`, so there are four small steps.
All paths are inside `src/features/user/` except the route file.

**1. Validation.** Nothing to add: `userSchemas.update` (in `validators/user-validators-v1.ts`) already
validates `fullName`. You attach it to the route in step 3.

**2. Controller** in `controllers/user-update-me-controller.ts`.
Controllers extend the feature's base class, which already gives you `this.Services`, `this.Utils`, `this.msg` and `this.env`:

```ts
import type { FastifyReply, FastifyRequest } from "fastify";

import type { UpdateUserInput } from "../validators/user-validators-v1.js";

import UserBaseController from "./user-base-controller.js";

class UpdateMeUserController extends UserBaseController {
  protected async module(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply> {
    const current = request.currentUser; // set by the authenticated middleware
    if (!current) return this.respond(reply, "UNAUTHORIZED");

    const user = await this.Services.User.Update.call({
      id: current.id,
      data: request.body as UpdateUserInput,
    });
    if (!user) return this.respond(reply, "SERVER_ERROR");

    return this.respond(reply, "SUCCESS", {
      data: this.Utils.Mapper.toPublic(user),
    });
  }
}

export default UpdateMeUserController;
```

**3. Register it** in `controllers/index.ts`, then add the route in `src/app/routes/v1/user-routes.ts`:

```ts
// controllers/index.ts
const UserControllers = {
  // ...existing controllers
  UpdateMe: new UpdateMeUserController(),
};

// user-routes.ts
app.patch(
  "/me",
  {
    config: { rateLimit: rateLimit({ limit: 20, minutes: 5 }) },
    schema: { body: userSchemas.update },
    preValidation: [AuthMiddlewares.AuthenticatedUser.handler], // 401 before 400
  },
  UserControllers.UpdateMe.execute,
);
```

Put protection middlewares in `preValidation` so an anonymous request gets `401` and not `400`.
A middleware that needs the validated body (like the email check on sign-up) goes in `preHandler`.
Use `execute` as the handler (it is an arrow function, so `this` survives).

**4. Test** in `tests/auth/update-me.test.ts`, following the four steps from [What a test looks like](#what-a-test-looks-like).
Use `request(app.server)` and the cookie helpers from `tests/lib/auth.ts` to send the access token.

Then run `pnpm check && pnpm test`.

## Adding a whole new feature (new table)

1. Add the model to `prisma/schema.prisma`, then run `pnpm prisma:migrate` and `pnpm prisma:generate`.
2. Copy `src/features/user/` to `src/features/<feature>/` and rename the files (`user-…` becomes `<feature>-…`).
   Keep the subfolder names: `controllers/`, `middlewares/`, `services/`, `utils/`, `validators/`.
3. In `services/<entity>/`, write one class per query and expose them from `index.ts`:

   ```ts
   class PostCreateService extends BaseService<Prisma.PostUncheckedCreateInput, Post> {
     protected async transaction(data: Prisma.PostUncheckedCreateInput): Promise<Post> {
       return this.database.post.create({ data });
     }
   }

   // services/post/index.ts
   const Post = { Create: new PostCreateService() };
   export default Post;
   ```

4. Add `src/app/routes/v1/<feature>-routes.ts` (a default-exported `FastifyPluginAsync`) and register it in `src/app/routes/index.ts`:

   ```ts
   await app.register(postRoutes, { prefix: "/posts" });
   ```

5. Add tests in `tests/<feature>/`, then run `pnpm check && pnpm test`.

## Scripts

| Script                 | Description                                                    |
| ---------------------- | -------------------------------------------------------------- |
| `pnpm dev`             | Start in watch mode                                            |
| `pnpm build`           | Generate Prisma client, compile, fix `@/` paths                |
| `pnpm start`           | Run the build (`dist/server.js`)                               |
| `pnpm test`            | Run the tests once                                             |
| `pnpm test:watch`      | Run the tests and re-run on change                             |
| `pnpm test:coverage`   | Tests with coverage (needs `@vitest/coverage-v8`, not installed) |
| `pnpm typecheck`       | Check types in source and tests                                |
| `pnpm lint`            | ESLint                                                         |
| `pnpm format`          | Format with Prettier                                           |
| `pnpm format:check`    | Check formatting only                                          |
| `pnpm check`           | lint + format check + typecheck                                |
| `pnpm security:check`  | Audit production dependencies                                  |
| `pnpm prisma:generate` | Generate the Prisma client                                     |
| `pnpm prisma:migrate`  | Create and apply a migration (dev)                             |
| `pnpm prisma:deploy`   | Apply existing migrations                                      |
| `pnpm prisma:seed`     | Seed script (none configured yet)                              |

## Not included

On purpose, to keep the template small. Each is a separate piece of work:

- **Email verification and password reset**: needs an email provider and one-time tokens.
- **OAuth / social login**: add a new feature folder and keep the same cookie and token helpers.
- **Roles and permissions**: add a `role` column and a middleware that checks it.
- **Shared rate limiting**: the counters are in memory, so they reset on restart and are per instance.
  `@fastify/rate-limit` accepts a Redis client when you need more than one instance.
- **Expired refresh-token cleanup**: rows are only removed on logout and rotation. Run a periodic delete.
- **API docs (OpenAPI/Swagger)**: the Zod schemas can feed it when you need it.

## Express vs Fastify

The architecture is the same. These are the differences you will notice:

| Topic                | Express template                          | Fastify template                                              |
| -------------------- | ----------------------------------------- | ------------------------------------------------------------- |
| Handler arguments    | `req, res, next`                          | `request, reply` (no `next`)                                  |
| Sending a response   | `this.respond(res, key, opts)`            | `this.respond(reply, key, opts)`                              |
| Errors               | `try/catch` in the base classes, `next(error)` | Throw, Fastify calls the error handler                   |
| Routes               | `BaseRoute` + `IRoute` objects            | Fastify plugins: `app.post(path, options, handler)`           |
| Validation           | `Validator.use(rules)` middleware         | Zod schema in the route's `schema` option                     |
| Rate limiting        | Own limiter class                         | `@fastify/rate-limit`, set with `config: { rateLimit: rateLimit(...) }` |
| Middleware order     | Array order                               | Hook order: `preValidation` (protection), then `preHandler`   |
| Controller as handler | Called through `BaseRoute`               | Pass `controller.execute` (an arrow function)                 |
| Cookie lifetime      | `maxAge` in milliseconds                  | `maxAge` in **seconds**                                       |
| Request logging      | `pino-http`                               | Fastify's built-in logging with the shared pino instance      |
| App object           | `App.instance` is an Express app          | `App.instance` is a Fastify instance; `ready()` and `close()` for tests |
| Shutdown             | Handlers in `server.ts`                   | `close-with-grace`                                            |
| URLs                 | `/api/auth/...`                           | `/api/v1/auth/...`                                            |

## License

ISC