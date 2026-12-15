import type { FastifyPluginAsync } from "fastify";

import userRoutes from "@/app/routes/v1/user-routes.js";
// import productRoutes from "@/features/product/product-routes.js";
// import orderRoutes from "@/features/order/order-routes.js";

const v1Routes: FastifyPluginAsync = async (app) => {
  await app.register(userRoutes, { prefix: "/auth" });
  // await app.register(productRoutes, { prefix: "/products" });
  // await app.register(orderRoutes, { prefix: "/orders" });
};

const routes: FastifyPluginAsync[] = [
  async (app) => {
    await app.register(v1Routes, { prefix: "/v1" });
  },
];

export default routes;
