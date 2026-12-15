import { z } from "zod";

export const idSchemas = {
  params: z.object({
    id: z.uuid(),
  }),
};

export type IdParams = z.infer<typeof idSchemas.params>;
