import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { app, closeApp } from "@tests/lib/app.js";
import {
  cookieValue,
  findSetCookie,
  setCookies,
  userDeps,
} from "@tests/lib/auth.js";
import { closeDb, prisma, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { ROUTES } from "@tests/lib/routes.js";

const valid = {
  email: "new.user@example.com",
  fullName: "New User",
  password: "Password123!",
};

describe(`POST ${ROUTES.signUp}`, () => {
  beforeEach(resetDb);
  afterAll(async () => {
    await closeApp();
    await closeDb();
  });

  it("creates the user and returns the public user (201)", async () => {
    const res = await request(app.server).post(ROUTES.signUp).send(valid);

    expect(res.status).toBe(201);
    expect(res.body.status).toBe(201);
    expect(res.body.message).toBe(userDeps.msg.SIGNED_UP);
    // toEqual on the exact shape also proves no password (or other field) leaks
    expect(res.body.data).toEqual({
      id: expect.any(String),
      email: valid.email,
      fullName: valid.fullName,
      status: "ACTIVE",
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it("stores the password hashed, never in plain text", async () => {
    await request(app.server).post(ROUTES.signUp).send(valid);

    const stored = await prisma.user.findUniqueOrThrow({
      where: { email: valid.email },
    });

    expect(stored.password).not.toBe(valid.password);
    expect(stored.password.startsWith("$argon2id$")).toBe(true);
  });

  it("signs the user in: sets the access and refresh cookies", async () => {
    const res = await request(app.server).post(ROUTES.signUp).send(valid);

    const access = findSetCookie(res, "access_token")!;
    const refresh = findSetCookie(res, "refresh_token")!;

    expect(access).toMatch(/HttpOnly/i);
    expect(access).toMatch(/SameSite=Strict/i);
    expect(access).toMatch(/Path=\/api(;|$)/);
    expect(access).toContain(
      `Max-Age=${userDeps.env.JWT_ACCESS_SECRET_KEY_EXPIRES_IN}`,
    );
    expect(access).not.toMatch(/;\s*Secure/i); // NODE_ENV=test

    expect(refresh).toMatch(/HttpOnly/i);
    expect(refresh).toMatch(/SameSite=Strict/i);
    expect(refresh).toMatch(/Path=\/api\/v1\/auth(;|$)/);
    expect(refresh).toContain(
      `Max-Age=${userDeps.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN}`,
    );
  });

  it("issues an access token with top-level claims for the new user", async () => {
    const res = await request(app.server).post(ROUTES.signUp).send(valid);

    const payload = userDeps.Utils.Token.verifyAccess(
      cookieValue(res, "access_token")!,
    );

    expect(payload?.sub).toBe(res.body.data.id);
    expect(payload?.email).toBe(valid.email);
    expect(payload?.fullName).toBe(valid.fullName);
    expect(payload?.status).toBe("ACTIVE");
  });

  it("saves the refresh token hashed, with the configured expiry", async () => {
    const res = await request(app.server).post(ROUTES.signUp).send(valid);

    const rawRefresh = cookieValue(res, "refresh_token")!;
    const rows = await prisma.refreshToken.findMany({
      where: { userId: res.body.data.id },
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].token).toBe(userDeps.Utils.Token.hashRefresh(rawRefresh));
    expect(rows[0].token).not.toBe(rawRefresh);

    const expectedExpiry =
      Date.now() + userDeps.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN * 1000;
    expect(Math.abs(rows[0].expiresAt.getTime() - expectedExpiry)).toBeLessThan(
      60_000,
    );
  });

  it("trims the full name", async () => {
    const res = await request(app.server)
      .post(ROUTES.signUp)
      .send({ ...valid, fullName: "  Jane Doe  " });

    expect(res.status).toBe(201);
    expect(res.body.data.fullName).toBe("Jane Doe");
  });

  it("ignores fields the client must not control (status, id)", async () => {
    const res = await request(app.server)
      .post(ROUTES.signUp)
      .send({ ...valid, status: "SUSPENDED", id: "attacker-chosen-id" });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("ACTIVE");
    expect(res.body.data.id).not.toBe("attacker-chosen-id");
  });

  it("returns 409 when the email already exists", async () => {
    await createUser({ email: valid.email });

    const res = await request(app.server).post(ROUTES.signUp).send(valid);

    expect(res.status).toBe(409);
    expect(res.body.status).toBe(409);
    expect(res.body.message).toBe(userDeps.msg.EMAIL_ALREADY_EXISTS);
    expect(await prisma.user.count()).toBe(1);
    expect(setCookies(res)).toHaveLength(0);
  });

  it.each([
    ["a missing email", { fullName: valid.fullName, password: valid.password }],
    ["an invalid email", { ...valid, email: "not-an-email" }],
    ["a short password", { ...valid, password: "short" }],
    ["a missing password", { email: valid.email, fullName: valid.fullName }],
    ["a too short full name", { ...valid, fullName: "A" }],
    ["a too long full name", { ...valid, fullName: "a".repeat(101) }],
    ["an empty body", {}],
  ])("returns 400 for %s and creates nothing", async (_label, body) => {
    const res = await request(app.server).post(ROUTES.signUp).send(body);

    expect(res.status).toBe(400);
    expect(res.body.status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
    expect(setCookies(res)).toHaveLength(0);
  });

  it("returns 500 without leaking the error when the service fails", async () => {
    vi.spyOn(userDeps.Services.User.Create, "call").mockRejectedValueOnce(
      new Error("boom"),
    );

    const res = await request(app.server).post(ROUTES.signUp).send(valid);

    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain("boom");
    expect(setCookies(res)).toHaveLength(0);
  });
});