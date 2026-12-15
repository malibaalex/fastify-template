import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { app } from "@tests/lib/app.js";
import {
  cookieValue,
  findSetCookie,
  setCookies,
  userDeps,
} from "@tests/lib/auth.js";
import { closeDb, prisma, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { ROUTES } from "@tests/lib/routes.js";

describe(`POST ${ROUTES.signIn}`, () => {
  beforeEach(resetDb);
  afterAll(closeDb);

  it("signs in and returns the public user (200)", async () => {
    const { user, password } = await createUser();

    const res = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: user.email, password });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe(userDeps.msg.SIGNED_IN);
    expect(res.body.data).toEqual({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: "ACTIVE",
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it("sets the access and refresh cookies", async () => {
    const { user, password } = await createUser();

    const res = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: user.email, password });

    const access = findSetCookie(res, "access_token")!;
    const refresh = findSetCookie(res, "refresh_token")!;

    expect(access).toMatch(/HttpOnly/i);
    expect(access).toMatch(/Path=\/api(;|$)/);
    expect(access).toContain(
      `Max-Age=${userDeps.env.JWT_ACCESS_SECRET_KEY_EXPIRES_IN}`,
    );
    expect(refresh).toMatch(/HttpOnly/i);
    expect(refresh).toMatch(/Path=\/api\/v1\/auth(;|$)/);
    expect(refresh).toContain(
      `Max-Age=${userDeps.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN}`,
    );

    const payload = userDeps.Utils.Token.verifyAccess(
      cookieValue(res, "access_token")!,
    );
    expect(payload?.sub).toBe(user.id);
    expect(payload?.email).toBe(user.email);
    expect(payload?.fullName).toBe(user.fullName);
    expect(payload?.status).toBe(user.status);
  });

  it("saves the refresh token hashed", async () => {
    const { user, password } = await createUser();

    const res = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: user.email, password });

    const raw = cookieValue(res, "refresh_token")!;
    const rows = await prisma.refreshToken.findMany({
      where: { userId: user.id },
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].token).toBe(userDeps.Utils.Token.hashRefresh(raw));
    expect(rows[0].token).not.toBe(raw);
  });

  it("creates a separate session on every sign-in", async () => {
    const { user, password } = await createUser();

    const first = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: user.email, password });
    const second = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: user.email, password });

    expect(cookieValue(first, "refresh_token")).not.toBe(
      cookieValue(second, "refresh_token"),
    );
    expect(
      await prisma.refreshToken.count({ where: { userId: user.id } }),
    ).toBe(2);
  });

  it("returns 401 for a wrong password", async () => {
    const { user } = await createUser();

    const res = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: user.email, password: "WrongPassword1!" });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_CREDENTIALS);
    expect(setCookies(res)).toHaveLength(0);
    expect(await prisma.refreshToken.count()).toBe(0);
  });

  it("returns 401 for an unknown email", async () => {
    const res = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: "nobody@example.com", password: "Password123!" });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_CREDENTIALS);
    expect(setCookies(res)).toHaveLength(0);
  });

  it("answers wrong password and unknown email identically (no user enumeration)", async () => {
    const { user } = await createUser();

    const wrongPassword = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: user.email, password: "WrongPassword1!" });
    const unknownEmail = await request(app.server)
      .post(ROUTES.signIn)
      .send({ email: "nobody@example.com", password: "WrongPassword1!" });

    expect(wrongPassword.status).toBe(unknownEmail.status);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it.each(["INACTIVE", "SUSPENDED"] as const)(
    "returns 403 for a %s user and issues no tokens",
    async (status) => {
      const { user, password } = await createUser({ status });

      const res = await request(app.server)
        .post(ROUTES.signIn)
        .send({ email: user.email, password });

      expect(res.status).toBe(403);
      expect(res.body.message).toBe(userDeps.msg.ACCOUNT_INACTIVE);
      expect(setCookies(res)).toHaveLength(0);
      expect(await prisma.refreshToken.count()).toBe(0);
    },
  );

  it.each([
    ["a missing password", { email: "user@example.com" }],
    ["a missing email", { password: "Password123!" }],
    ["an invalid email", { email: "not-an-email", password: "Password123!" }],
    ["a short password", { email: "user@example.com", password: "short" }],
    ["an empty body", {}],
  ])("returns 400 for %s", async (_label, body) => {
    const res = await request(app.server).post(ROUTES.signIn).send(body);

    expect(res.status).toBe(400);
    expect(setCookies(res)).toHaveLength(0);
  });
});