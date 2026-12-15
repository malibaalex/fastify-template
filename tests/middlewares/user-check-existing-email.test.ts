import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import UserMiddlewares from "@/features/user/middlewares/index.js";

import { userDeps } from "@tests/lib/auth.js";
import { closeDb, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { createProbe } from "@tests/lib/probe.js";

let probe: Awaited<ReturnType<typeof createProbe>>;

describe("CheckExistingUserEmail middleware", () => {
  beforeEach(async () => {
    await resetDb();
    probe = await createProbe(
      "post",
      UserMiddlewares.CheckExistingEmail.handler,
    );
  });

  afterAll(closeDb);

  it("proceeds when no user exists with the given email", async () => {
    const res = await request(probe.app.server)
      .post("/probe")
      .send({ email: "available@example.com" });

    expect(res.status).toBe(200);
    expect(probe.reached).toHaveBeenCalledOnce();
  });

  it("returns 409 when a user already exists with the given email", async () => {
    const existing = await createUser({ email: "taken@example.com" });

    const res = await request(probe.app.server)
      .post("/probe")
      .send({ email: existing.user.email });

    expect(res.status).toBe(409);
    expect(res.body.status).toBe(409);
    expect(res.body.message).toBe(userDeps.msg.EMAIL_ALREADY_EXISTS);
    expect(probe.reached).not.toHaveBeenCalled();
  });

  it("propagates 500 when email lookup throws", async () => {
    vi.spyOn(userDeps.Services.User.FindByEmail, "call").mockRejectedValueOnce(
      new Error("db error"),
    );

    const res = await request(probe.app.server)
      .post("/probe")
      .send({ email: "check@example.com" });

    expect(res.status).toBe(500);
    expect(probe.reached).not.toHaveBeenCalled();
  });
});