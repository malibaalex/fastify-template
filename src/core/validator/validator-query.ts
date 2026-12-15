import { z } from "zod";
import type { Rule } from "@/core/base/base-validator.js";

export const querySchemas = {
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export type QueryParams = z.infer<typeof querySchemas.query>;

export const queryRules = {
  query: [{ source: "query", schema: querySchemas.query }],
} satisfies Record<string, Rule[]>;
