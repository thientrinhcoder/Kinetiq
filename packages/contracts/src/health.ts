import { z } from "zod";
import { IsoDateTimeSchema } from "./common.js";

/** Phản hồi `GET /api/health`. */
export const HealthResponseSchema = z
  .object({
    status: z.literal("ok"),
    service: z.literal("kinetiq-api"),
    version: z.string().min(1),
    time: IsoDateTimeSchema,
    uptimeSec: z.number().int().nonnegative(),
  })
  .meta({ id: "HealthResponse" });
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
