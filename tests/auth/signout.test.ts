import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { app } from "@tests/lib/app.js";
import { cookieHeader, isCleared, signIn, userDeps } from "@tests/lib/auth.js";
import { closeDb, prisma, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { ROUTES } from "@tests/lib/routes.js";

function signOutWith(cookies: Record<string, string>) {
  return request(app.server)
    .post(ROUTES.signOut)
    .set("Cookie", cookieHeader(cookies));
}

describe(`POST ${ROUTES.signOut}`, () => {
  beforeEach(resetDb);
  afterAll(closeDb);

  it("revokes the refresh token and clears both cookies (200)", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await signOutWith({
      access_token: session.accessToken,
      refresh_token: session.refreshToken,
    });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe(userDeps.msg.SIGNED_OUT);
    expect(
      await prisma.refreshToken.count({ where: { userId: user.id } }),
    ).toBe(0);
    expect(isCleared(res, "access_token")).toBe(true);
    expect(isCleared(res, "refresh_token")).toBe(true);
  });

  it("makes the revoked refresh token unusable", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);
    await signOutWith({ refresh_token: session.refreshToken });

    const res = await request(app.server)
      .post(ROUTES.refresh)
      .set("Cookie", cookieHeader({ refresh_token: session.refreshToken }));

    expect(res.status).toBe(401);
  });

  it("only ends the current session", async () => {
    const { user, password } = await createUser();
    const sessionA = await signIn(app, user.email, password);
    const sessionB = await signIn(app, user.email, password);

    await signOutWith({ refresh_token: sessionA.refreshToken });

    const rows = await prisma.refreshToken.findMany({
      where: { userId: user.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].token).toBe(
      userDeps.Utils.Token.hashRefresh(sessionB.refreshToken),
    );
  });

  it("does not touch other users' sessions", async () => {
    const alice = await createUser();
    const bob = await createUser();
    const aliceSession = await signIn(app, alice.user.email, alice.password);
    await signIn(app, bob.user.email, bob.password);

    await signOutWith({ refresh_token: aliceSession.refreshToken });

    expect(
      await prisma.refreshToken.count({ where: { userId: bob.user.id } }),
    ).toBe(1);
  });

  it("succeeds and clears cookies even when no cookie is sent", async () => {
    const res = await request(app.server).post(ROUTES.signOut);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe(userDeps.msg.SIGNED_OUT);
    expect(isCleared(res, "access_token")).toBe(true);
    expect(isCleared(res, "refresh_token")).toBe(true);
  });

  it("succeeds for an unknown or already revoked refresh token", async () => {
    const res = await signOutWith({ refresh_token: "garbage" });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe(userDeps.msg.SIGNED_OUT);
    expect(isCleared(res, "refresh_token")).toBe(true);
  });

  it("is idempotent", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const first = await signOutWith({ refresh_token: session.refreshToken });
    const second = await signOutWith({ refresh_token: session.refreshToken });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.message).toBe(userDeps.msg.SIGNED_OUT);
    expect(second.body.message).toBe(userDeps.msg.SIGNED_OUT);
  });
});