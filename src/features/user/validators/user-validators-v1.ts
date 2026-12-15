import { z } from "zod";

import { idSchemas } from "@/core/validator/validator-id.js";

// Single source of truth for every user field.
// Define a field once here, then compose it into create/update below.
export const userFields = {
  email: z.email(),
  fullName: z.string().trim().min(2).max(100),
  password: z.string().min(8),
};

export const userSchemas = {
  create: z.object({
    email: userFields.email,
    fullName: userFields.fullName,
    password: userFields.password,
  }),

  signin: z.object({
    email: userFields.email,
    password: userFields.password,
  }),

  update: z.object({
    fullName: userFields.fullName,
  }),
};

export type CreateUserInput = z.infer<typeof userSchemas.create>;
export type SignInInput = z.infer<typeof userSchemas.signin>;
export type UpdateUserInput = z.infer<typeof userSchemas.update>;
