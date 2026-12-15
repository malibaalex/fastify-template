import "fastify";

import type { UserWithProfile } from "./user.js";

declare module "fastify" {
  interface FastifyRequest {
    currentUser?: UserWithProfile;
  }
}
