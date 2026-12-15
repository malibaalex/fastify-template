import type { Prisma, UserStatus } from "@/generated/prisma/client.js";

export type UserWithProfile = Prisma.UserGetPayload<{
  include: { userProfile: true };
}>;

export type RefreshTokenWithUser = Prisma.RefreshTokenGetPayload<{
  include: { user: { include: { userProfile: true } } };
}>;

export type AccessTokenData = {
  sub: string;
  email: string;
  fullName: string;
  status: UserStatus;
};

export type AccessPayload = AccessTokenData;

export type JwtPayload = AccessTokenData & {
  iat: number;
  exp: number;
};

export type RefreshPayload = {
  sub: string;
};

export type VerifiedRefreshPayload = RefreshPayload & {
  jti?: string;
  iat: number;
  exp: number;
};
