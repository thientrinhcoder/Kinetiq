// Chọn adapter theo mã nguồn. Thêm nguồn mới chỉ cần `register`; đổi sang adapter dự phòng của
// cùng nguồn dùng `register(adapter, { replace: true })`. Code gọi luôn chỉ `get(source)`.
import type { HealthSource, SourceId } from "./health-source.js";
import { createGarminPersonalApiAdapterFromEnv } from "./garmin/personal-api-adapter.js";

export class UnknownSourceError extends Error {
  override readonly name = "UnknownSourceError";

  constructor(readonly source: SourceId) {
    super(`Chưa hỗ trợ nguồn dữ liệu "${source}".`);
  }
}

export interface RegisterOptions {
  /** Thay adapter đang đăng ký cho cùng nguồn (ví dụ chuyển sang adapter dự phòng). */
  replace?: boolean;
}

export class HealthSourceRegistry {
  private readonly adapters = new Map<SourceId, HealthSource>();

  register(adapter: HealthSource, options: RegisterOptions = {}): this {
    if (this.adapters.has(adapter.source) && !options.replace) {
      throw new Error(
        `Nguồn "${adapter.source}" đã có adapter; dùng { replace: true } nếu muốn thay bằng adapter khác.`,
      );
    }
    this.adapters.set(adapter.source, adapter);
    return this;
  }

  get(source: SourceId): HealthSource {
    const adapter = this.adapters.get(source);
    if (!adapter) throw new UnknownSourceError(source);
    return adapter;
  }

  has(source: SourceId): boolean {
    return this.adapters.has(source);
  }

  list(): SourceId[] {
    return [...this.adapters.keys()];
  }
}

/** Registry mặc định của ứng dụng: Garmin Personal API, base URL đọc từ môi trường. */
export function createDefaultRegistry(
  env: Record<string, string | undefined> = process.env,
): HealthSourceRegistry {
  return new HealthSourceRegistry().register(createGarminPersonalApiAdapterFromEnv(env));
}
