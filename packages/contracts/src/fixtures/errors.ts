import { ApiErrorSchema } from "../errors.js";

export const validationErrorFixture = ApiErrorSchema.parse({
  error: {
    code: "VALIDATION_FAILED",
    message: "Dữ liệu gửi lên không hợp lệ.",
    details: [{ path: "source", message: "Nguồn dữ liệu phải là \"garmin\"." }],
  },
});

export const rateLimitedErrorFixture = ApiErrorSchema.parse({
  error: {
    code: "RATE_LIMITED",
    message: "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.",
  },
});
