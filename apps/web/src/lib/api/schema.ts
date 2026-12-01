// Kiểu cấu trúc tối thiểu của một schema Zod, để apps/web không phải phụ thuộc trực tiếp `zod`.
// Schema của `@kinetiq/contracts` khớp kiểu này, và kiểu dữ liệu được suy ra từ chính schema.

export interface SchemaIssue {
  readonly path: ReadonlyArray<PropertyKey>;
  readonly message: string;
}

export type SafeParseResult<T> =
  | { success: true; data: T }
  | { success: false; error: { issues: ReadonlyArray<SchemaIssue> } };

export interface Schema<T> {
  safeParse(data: unknown): SafeParseResult<T>;
}

/** Kiểu dữ liệu đã parse của một schema. */
export type SchemaOutput<S> = S extends Schema<infer T> ? T : never;
