// Single place for every URL the tests hit.
export const ROUTES = {
  signUp: "/api/v1/auth/signup",
  signIn: "/api/v1/auth/signin",
  refresh: "/api/v1/auth/refresh",
  signOut: "/api/v1/auth/signout",
  me: "/api/v1/auth/me",
} as const;