import type { FastifyPluginAsync } from "fastify";

import { rateLimit } from "@/core/utils/index.js";
import UserControllers from "@/features/user/controllers/index.js";
import UserMiddlewares from "@/features/user/middlewares/index.js";
import { userSchemas } from "@/features/user/validators/user-validators-v1.js";

const userRoutes: FastifyPluginAsync = async (app) => {
  app.post(
    "/signup",
    {
      config: { rateLimit: rateLimit({ limit: 5, minutes: 15 }) },
      schema: { body: userSchemas.create },
      preHandler: [UserMiddlewares.CheckExistingEmail.handler],
    },
    UserControllers.SignUp.execute,
  );

  app.post(
    "/signin",
    {
      config: { rateLimit: rateLimit({ limit: 5, minutes: 15 }) },
      schema: { body: userSchemas.signin },
    },
    UserControllers.SignIn.execute,
  );

  app.post(
    "/refresh",
    {
      config: { rateLimit: rateLimit({ limit: 20, minutes: 5 }) },
    },
    UserControllers.Refresh.execute,
  );

  app.post("/signout", UserControllers.SignOut.execute);

  app.get(
    "/me",
    { preHandler: [UserMiddlewares.AuthenticatedUser.handler] },
    UserControllers.GetMe.execute,
  );
};

export default userRoutes;
