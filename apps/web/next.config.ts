import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// Trình duyệt chỉ gọi `/api/*` cùng origin; Next chuyển tiếp sang apps/api.
// Lưu ý: rewrite được ghi vào bản build, nên đổi KINETIQ_API_URL cần build lại.
const apiUrl = process.env.KINETIQ_API_URL ?? "http://localhost:3001";

// Bản build cho image Docker (Dockerfile ở gốc repo) bật `standalone`: Next gom server tối giản cùng đúng
// các gói cần chạy, truy vết từ gốc monorepo. `next dev` và `next start` trên máy không bị ảnh hưởng.
const standalone = process.env.KINETIQ_WEB_STANDALONE === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@kinetiq/contracts", "@kinetiq/scoring"],
  ...(standalone
    ? { output: "standalone" as const, outputFileTracingRoot: fileURLToPath(new URL("../..", import.meta.url)) }
    : {}),
  // Next cắt lời gọi chuyển tiếp sau 30 giây theo mặc định; viết nhận định AI chờ tới 60 giây ở trình duyệt.
  experimental: { proxyTimeout: 75_000 },
  // Service worker không được cache ở trình duyệt/CDN, nếu không bản cập nhật bị kẹt.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
