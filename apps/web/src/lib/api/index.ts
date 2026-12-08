// Lớp gọi API có kiểu: endpoint khai báo một lần, kiểu suy ra từ schema của `@kinetiq/contracts`.
export { createApiClient, type ApiClient, type ApiClientOptions, type CallArgs, type CallOptions } from "./client";
export { defineEndpoint, endpoints, type ApiPath, type Endpoint, type HttpMethod } from "./endpoints";
export {
  ApiClientError,
  isApiClientError,
  parseRetryAfter,
  retryAfterFromBody,
  userMessageFor,
  type ApiClientErrorInit,
  type ApiErrorKind,
} from "./errors";
export type { Schema, SchemaIssue, SchemaOutput } from "./schema";
