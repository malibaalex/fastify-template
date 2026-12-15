import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { app } from "@tests/lib/app.js";
import { cookieHeader, makeToken, signIn } from "@tests/lib/auth.js";
import { closeDb, prisma, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { ROUTES } from "@tests/lib/routes.js";

describe(`GET ${ROUTES.me}`, () => {
  beforeEach(resetDb);
  afterAll(closeDb);

  it("returns the current user from the access cookie (200)", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Cookie", cookieHeader({ access_token: session.accessToken }));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      status: "ACTIVE",
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it("accepts a Bearer token in the Authorization header", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Authorization", `Bearer ${session.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(user.id);
  });

  it("never exposes the password hash or the profile relation", async () => {
    const { user, password } = await createUser();
    await prisma.userProfile.create({ data: { userId: user.id } });
    const session = await signIn(app, user.email, password);

    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Cookie", cookieHeader({ access_token: session.accessToken }));

    expect(res.status).toBe(200);
    expect(res.body.data).not.toHaveProperty("password");
    expect(res.body.data).not.toHaveProperty("userProfile");
    expect(JSON.stringify(res.body)).not.toContain("argon2");
  });

  it("returns 401 without a token", async () => {
    const res = await request(app.server).get(ROUTES.me);

    expect(res.status).toBe(401);
    expect(res.body.status).toBe(401);
  });

  it("returns 401 for a malformed token", async () => {
    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Cookie", cookieHeader({ access_token: "not-a-jwt" }));

    expect(res.status).toBe(401);
  });

  it("returns 401 for an expired token", async () => {
    const { user } = await createUser();

    const res = await request(app.server)
      .get(ROUTES.me)
      .set(
        "Cookie",
        cookieHeader({
          access_token: makeToken("access", user.id, { expiresIn: -10 }),
        }),
      );

    expect(res.status).toBe(401);
  });

  it("returns 401 for a token signed with the wrong secret", async () => {
    const { user } = await createUser();
    const forged = makeToken("access", user.id, { secret: "x".repeat(40) });

    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Authorization", `Bearer ${forged}`);

    expect(res.status).toBe(401);
  });

  it("returns 401 when a refresh token is used as an access token", async () => {
    const { user } = await createUser();

    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Authorization", `Bearer ${makeToken("refresh", user.id)}`);

    expect(res.status).toBe(401);
  });

  it("returns 401 for a non-Bearer Authorization scheme", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Authorization", `Basic ${session.accessToken}`);

    expect(res.status).toBe(401);
  });

  it("returns 401 when the user was deleted after the token was issued", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);
    await prisma.user.delete({ where: { id: user.id } });

    const res = await request(app.server)
      .get(ROUTES.me)
      .set("Cookie", cookieHeader({ access_token: session.accessToken }));

    expect(res.status).toBe(401);
  });

  it.each(["INACTIVE", "SUSPENDED"] as const)(
    "returns 401 when the user became %s after the token was issued",
    async (status) => {
      const { user, password } = await createUser();
      const session = await signIn(app, user.email, password);
      await prisma.user.update({ where: { id: user.id }, data: { status } });

      const res = await request(app.server)
        .get(ROUTES.me)
        .set("Cookie", cookieHeader({ access_token: session.accessToken }));

      expect(res.status).toBe(401);
    },
  );
});