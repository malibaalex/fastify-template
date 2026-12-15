export const USER_MSG = {
  INVALID_CREDENTIALS: "email or password incorrect",
  ACCOUNT_INACTIVE: "account is not active",
  EMAIL_ALREADY_EXISTS: "email already exists",
  USER_NOT_FOUND: "user not found",
  USER_NOT_FOUND_OR_INACTIVE: "user not found or inactive",
  UNAUTHORIZED_USER: "unauthorized user",
  AUTHENTICATION_REQUIRED: "authentication required",
  INVALID_ACCESS_TOKEN: "invalid or expired access token",
  SESSION_EXPIRED: "session expired, please sign in again",
  INVALID_REFRESH_TOKEN: "invalid or expired refresh token",
  SIGNED_UP: "user created successfully",
  SIGNED_IN: "signed in successfully",
  SIGNED_OUT: "signed out successfully",
} as const;

export type UserMessageKey = keyof typeof USER_MSG;
