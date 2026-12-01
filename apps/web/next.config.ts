import type { NextConfig } from "next";

// Trình duyệt chỉ gọi `/api/*` cùng origin; Next chuyển tiếp sang apps/api.
// Lưu ý: rewrite được ghi vào bản build, nên đổi KINETIQ_API_URL cần build lại.
const apiUrl = process.env.KINETIQ_API_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@kinetiq/contracts"],
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
