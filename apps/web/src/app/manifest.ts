import type { MetadataRoute } from "next";
import { START_URL } from "@/lib/pwa/last-tab";

// Phục vụ ở /manifest.webmanifest; Next tự chèn <link rel="manifest"> vào <head>.
// Biểu tượng theo docs/design/pwa-assets.md: bản `any` và `maskable` tách riêng, không gộp.
export default function manifest(): MetadataRoute.Manifest {
  return {
    // `id` cố định để đổi `start_url` sau này không biến thành một app khác.
    id: "/",
    name: "Kinetiq",
    short_name: "Kinetiq",
    description: "Theo dõi hồi phục, giấc ngủ và vận động của cả gia đình từ dữ liệu Garmin.",
    lang: "vi",
    dir: "ltr",
    // Tham số `nguon=pwa` cho biết app vừa mở từ màn hình chính để khôi phục tab cuối.
    start_url: START_URL,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0a0c0f",
    background_color: "#0a0c0f",
    categories: ["health", "fitness"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
