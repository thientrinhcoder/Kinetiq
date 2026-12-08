import { Controller, Get } from "@nestjs/common";
import type { HealthResponse } from "@kinetiq/contracts";
import { Public } from "../auth/auth-decorators.js";
import { API_VERSION } from "../config.js";

@Public()
@Controller("health")
export class HealthController {
  @Get()
  check(): HealthResponse {
    return {
      status: "ok",
      service: "kinetiq-api",
      version: API_VERSION,
      time: new Date().toISOString(),
      uptimeSec: Math.floor(process.uptime()),
    };
  }
}
