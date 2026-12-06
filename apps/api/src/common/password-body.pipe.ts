import type { PipeTransform } from "@nestjs/common";
import { PasswordSchema } from "@kinetiq/contracts";
import type { z } from "zod";
import { AuthApiException } from "./auth-api-exception.js";
import { ZodValidationPipe } from "./zod-validation.pipe.js";

/**
 * Kiểm thân request có mật khẩu mới: mật khẩu ở `passwordField` không đạt quy tắc 4 thì
 * `400 WEAK_PASSWORD` theo hợp đồng auth; lỗi khác vẫn là `400 VALIDATION_FAILED` như `ZodValidationPipe`.
 */
export class PasswordBodyPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  private readonly fallback: ZodValidationPipe<T>;

  constructor(
    schema: T,
    private readonly passwordField: string,
  ) {
    this.fallback = new ZodValidationPipe(schema);
  }

  transform(value: unknown): z.output<T> {
    const password = typeof value === "object" && value !== null ? (value as Record<string, unknown>)[this.passwordField] : undefined;
    if (typeof password === "string" && !PasswordSchema.safeParse(password).success) {
      throw new AuthApiException("WEAK_PASSWORD");
    }
    return this.fallback.transform(value);
  }
}
