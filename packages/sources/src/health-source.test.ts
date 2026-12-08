import { describe, it } from "vitest";

describe("SourceError", () => {
  it.todo("giữ mã SourceErrorCode, lời tiếng Việt và retryAfterSec khi được truyền");
  it.todo("message bằng messageVi, name là SourceError");
  it.todo("toOutcome trả ok = false kèm errorCode và message, chỉ có retryAfterSec khi đã biết");
  it.todo("toOutcome bỏ trường retryAfterSec khi không có, không gán undefined");
  it.todo("isSourceError nhận đúng SourceError và từ chối Error thường, chuỗi, null");
});
