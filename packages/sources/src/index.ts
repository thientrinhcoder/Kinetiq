// Bộ nối nguồn dữ liệu sức khoẻ (Garmin Personal API trước tiên).
// Code gọi lấy adapter qua `HealthSourceRegistry`, không import adapter cụ thể.
export const PACKAGE_NAME = "@kinetiq/sources";

export * from "./health-source.js";
export * from "./registry.js";
export * from "./garmin/endpoints.js";
export * from "./garmin/personal-api-adapter.js";
export * from "./garmin/normalize.js";
export * from "./garmin/merge-devices.js";
