import { z } from "zod";

import type { Rule } from "@/core/base/base-validator.js";

export const idSchemas = {
  params: z.object({
    id: z.uuid(),
  }),
};

export type IdParams = z.infer<typeof idSchemas.params>;

export const idRules = {
  params: [{ source: "params", schema: idSchemas.params }],
} satisfies Record<string, Rule[]>;
