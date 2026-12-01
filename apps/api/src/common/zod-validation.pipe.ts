import { HttpStatus, type PipeTransform } from "@nestjs/common";
import type { z } from "zod";
import { ApiException } from "./api-exception.js";

/** Kiểm tra đầu vào bằng schema Zod từ `@kinetiq/contracts`; sai thì trả 400 VALIDATION_FAILED. */
export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new ApiException(
      HttpStatus.BAD_REQUEST,
      "VALIDATION_FAILED",
      "Dữ liệu gửi lên không hợp lệ.",
      result.error.issues.map((issue) => ({
        path: issue.path.map(String).join("."),
        message: issue.message,
      })),
    );
  }
}
