import { Controller, Get, Inject, Req } from "@nestjs/common";
import { MeResponseSchema, type MeResponse } from "@kinetiq/contracts";
import { passkey, type Database } from "@kinetiq/db";
import { fromNodeHeaders } from "better-auth/node";
import { eq } from "drizzle-orm";
import type { Request } from "express";
import type { Auth } from "../auth/auth.js";
import { AUTH, DATABASE } from "../auth/auth.module.js";
import { AuthApiException } from "../common/auth-api-exception.js";

@Controller("me")
export class MeController {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  /** Người dùng của phiên hiện tại, từ cookie phiên hoặc `Authorization: Bearer <token>`. */
  @Get()
  async me(@Req() req: Request): Promise<MeResponse> {
    const session = await this.auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session) throw new AuthApiException("UNAUTHENTICATED");
    const { user } = session;
    const [firstPasskey] = await this.db
      .select({ id: passkey.id })
      .from(passkey)
      .where(eq(passkey.userId, user.id))
      .limit(1);
    return MeResponseSchema.parse({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: user.mustChangePassword ?? false,
        hasPasskey: firstPasskey !== undefined,
      },
    });
  }
}
