import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { app } from "@tests/lib/app.js";
import {
  cookieHeader,
  cookieValue,
  findSetCookie,
  isCleared,
  makeToken,
  signIn,
  storeRefreshToken,
  userDeps,
} from "@tests/lib/auth.js";
import { closeDb, prisma, resetDb } from "@tests/lib/db.js";
import { createUser } from "@tests/lib/factories.js";
import { ROUTES } from "@tests/lib/routes.js";

function refreshWith(token: string) {
  return request(app.server)
    .post(ROUTES.refresh)
    .set("Cookie", cookieHeader({ refresh_token: token }));
}

describe(`POST ${ROUTES.refresh}`, () => {
  beforeEach(resetDb);
  afterAll(closeDb);

  it("issues new cookies and rotates the refresh token (200)", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await refreshWith(session.refreshToken);

    expect(res.status).toBe(200);
    expect(res.body.message).toBe(userDeps.msg.SIGNED_IN);

    const newRefresh = cookieValue(res, "refresh_token")!;
    expect(newRefresh).toBeTruthy();
    expect(newRefresh).not.toBe(session.refreshToken);
    expect(
      userDeps.Utils.Token.verifyAccess(cookieValue(res, "access_token")!)?.sub,
    ).toBe(user.id);
    expect(findSetCookie(res, "refresh_token")).toMatch(
      /Path=\/api\/auth(;|$)/,
    );
  });

  it("replaces the stored token: old hash gone, new hash saved", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await refreshWith(session.refreshToken);

    const rows = await prisma.refreshToken.findMany({
      where: { userId: user.id },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].token).toBe(
      userDeps.Utils.Token.hashRefresh(cookieValue(res, "refresh_token")!),
    );
    expect(rows[0].token).not.toBe(
      userDeps.Utils.Token.hashRefresh(session.refreshToken),
    );
  });

  it("rejects a refresh token that was already rotated (reuse)", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);
    await refreshWith(session.refreshToken);

    const res = await refreshWith(session.refreshToken);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.SESSION_EXPIRED);
  });

  it("accepts the new token after a rotation (chained refresh)", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const first = await refreshWith(session.refreshToken);
    const second = await refreshWith(cookieValue(first, "refresh_token")!);

    expect(second.status).toBe(200);
    expect(second.body.message).toBe(userDeps.msg.SIGNED_IN);
  });

  it("leaves the user's other sessions untouched", async () => {
    const { user, password } = await createUser();
    const sessionA = await signIn(app, user.email, password);
    const sessionB = await signIn(app, user.email, password);

    await refreshWith(sessionA.refreshToken);

    const rows = await prisma.refreshToken.findMany({
      where: { userId: user.id },
    });
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => row.token)).toContain(
      userDeps.Utils.Token.hashRefresh(sessionB.refreshToken),
    );
    expect((await refreshWith(sessionB.refreshToken)).status).toBe(200);
  });

  it("returns 401 and clears the auth cookies when no refresh cookie is sent", async () => {
    const res = await request(app.server).post(ROUTES.refresh);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_REFRESH_TOKEN);
    expect(isCleared(res, "access_token")).toBe(true);
    expect(isCleared(res, "refresh_token")).toBe(true);
  });

  it("ignores an access cookie sent without a refresh cookie", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await request(app.server)
      .post(ROUTES.refresh)
      .set("Cookie", cookieHeader({ access_token: session.accessToken }));

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_REFRESH_TOKEN);
  });

  it("returns 401 for a malformed token", async () => {
    const res = await refreshWith("not-a-jwt");

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_REFRESH_TOKEN);
    expect(isCleared(res, "refresh_token")).toBe(true);
  });

  it("returns 401 when an access token is used as a refresh token", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);

    const res = await refreshWith(session.accessToken);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_REFRESH_TOKEN);
  });

  it("returns 401 for a token signed with the wrong secret, even if stored", async () => {
    const { user } = await createUser();
    const forged = makeToken("refresh", user.id, { secret: "x".repeat(40) });
    await storeRefreshToken(user.id, forged);

    const res = await refreshWith(forged);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_REFRESH_TOKEN);
  });

  it("returns 401 for a valid token that is not stored (revoked)", async () => {
    const { user } = await createUser();

    const res = await refreshWith(makeToken("refresh", user.id));

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.SESSION_EXPIRED);
  });

  it("returns 401 for an expired token", async () => {
    const { user } = await createUser();
    const expired = makeToken("refresh", user.id, { expiresIn: -10 });
    await storeRefreshToken(user.id, expired);

    const res = await refreshWith(expired);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.INVALID_REFRESH_TOKEN);
  });

  it("returns 401 when the stored row has expired", async () => {
    const { user } = await createUser();
    const token = makeToken("refresh", user.id);
    await storeRefreshToken(user.id, token, new Date(Date.now() - 1000));

    const res = await refreshWith(token);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.SESSION_EXPIRED);
  });

  it("returns 401 once the user is no longer active", async () => {
    const { user, password } = await createUser();
    const session = await signIn(app, user.email, password);
    await prisma.user.update({
      where: { id: user.id },
      data: { status: "SUSPENDED" },
    });

    const res = await refreshWith(session.refreshToken);

    expect(res.status).toBe(401);
    expect(res.body.message).toBe(userDeps.msg.USER_NOT_FOUND_OR_INACTIVE);
    expect(isCleared(res, "refresh_token")).toBe(true);
  });
});