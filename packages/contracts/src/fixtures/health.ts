import { HealthResponseSchema } from "../health.js";

export const healthOkFixture = HealthResponseSchema.parse({
  status: "ok",
  service: "kinetiq-api",
  version: "0.0.0",
  time: "2026-12-01T06:45:12+07:00",
  uptimeSec: 3725,
});
