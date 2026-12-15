import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { app, closeApp } from "@tests/lib/app.js";
import { closeDb } from "@tests/lib/db.js";
import { ROUTES } from "@tests/lib/routes.js";

describe("App", () => {
  afterAll(async () => {
    await closeApp();
    await closeDb();
  });

  it("responds with 200 and attaches x-request-id on GET /", async () => {
    const res = await request(app.server).get("/");

    expect(res.status).toBe(200);
    expect(res.headers["x-request-id"]).toEqual(expect.any(String));
    expect(res.headers["x-request-id"].length).toBeGreaterThan(0);
    expect(res.body).toMatchObject({
      data: { status: "ok" },
    });
  });

  it("responds with 200 on GET /health", async () => {
    const res = await request(app.server).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      data: { status: "ok" },
    });
  });

  it.each(["post", "put", "patch", "delete"] as const)(
    "rejects %s / with 405 method not allowed",
    async (method) => {
      const res = await request(app.server)[method]("/");

      expect(res.status).toBe(405);
    },
  );

  it("returns 404 for unknown routes", async () => {
    const res = await request(app.server).get("/does-not-exist");

    expect(res.status).toBe(404);
  });

it("registers feature routes under /api", async () => {
  const res = await request(app.server).post(ROUTES.signIn).send({});
  expect(res.status).not.toBe(404);
});

});