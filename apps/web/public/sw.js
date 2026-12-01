/* global self, caches, fetch, URL */
/*
 * Service worker Kinetiq, viết tay, không thư viện.
 *
 * Chiến lược:
 * - Cài đặt: cache trước trang /offline, các tệp /_next/static mà trang đó tham chiếu, và biểu tượng.
 * - Điều hướng: mạng trước; mất mạng thì trả /offline đã cache. KHÔNG lưu HTML trang vào cache vì
 *   trang có thể chứa dữ liệu sức khoẻ cá nhân của người đã đăng nhập.
 * - Tài sản tĩnh có tên băm (/_next/static/*) và ảnh (/icons/*, /splash/*): cache trước.
 * - /api/*, yêu cầu không phải GET, khác origin, RSC: không chặn, không cache, đi thẳng ra mạng.
 * - Cập nhật: đổi CACHE_VERSION khi đổi chiến lược. Bản mới kích hoạt ngay (skipWaiting) nhưng
 *   không tự tải lại trang đang mở; an toàn vì điều hướng luôn lấy mạng trước, và tệp băm cũ vẫn
 *   tải được từ mạng. Cache "kinetiq-*" của phiên bản cũ bị xoá khi kích hoạt.
 */

const CACHE_VERSION = 1;
const CACHE_PREFIX = "kinetiq-";
const STATIC_CACHE = `${CACHE_PREFIX}static-v${CACHE_VERSION}`;
const OFFLINE_URL = "/offline";

const PRECACHE_URLS = [
  "/icons/icon.svg",
  "/icons/icon-192.png",
  "/icons/apple-touch-icon-180.png",
  "/icons/favicon-32.png",
];

const CACHEABLE_PATH = /^\/(?:_next\/static\/|icons\/|splash\/)/;
const NEXT_ASSET_IN_HTML = /(?:href|src)="(\/_next\/static\/[^"?#]+)"/g;

/** Phản hồi có được phép lưu cache không: chỉ 200 cùng origin, không private/no-store, không Vary: Cookie. */
function isCacheableResponse(response) {
  if (!response || response.status !== 200 || response.type !== "basic") return false;
  const cacheControl = (response.headers.get("Cache-Control") || "").toLowerCase();
  if (cacheControl.includes("no-store") || cacheControl.includes("private")) return false;
  const vary = (response.headers.get("Vary") || "").toLowerCase();
  return !vary.split(",").some((value) => value.trim() === "cookie" || value.trim() === "*");
}

async function precache() {
  const cache = await caches.open(STATIC_CACHE);

  // Trang ngoại tuyến là bắt buộc: lỗi thì cài đặt thất bại và SW cũ (nếu có) tiếp tục chạy.
  const offlineResponse = await fetch(OFFLINE_URL, { cache: "reload", credentials: "omit" });
  if (!offlineResponse.ok) throw new Error(`Không tải được ${OFFLINE_URL}: ${offlineResponse.status}`);
  const html = await offlineResponse.clone().text();
  await cache.put(OFFLINE_URL, offlineResponse);

  // CSS, JS và phông mà trang ngoại tuyến cần; tệp phụ lỗi không làm hỏng cài đặt.
  const assetUrls = new Set(PRECACHE_URLS);
  for (const match of html.matchAll(NEXT_ASSET_IN_HTML)) assetUrls.add(match[1]);
  await Promise.all(
    [...assetUrls].map(async (url) => {
      try {
        const response = await fetch(url, { credentials: "omit" });
        if (isCacheableResponse(response)) await cache.put(url, response);
      } catch {
        // Bỏ qua: sẽ được cache khi trang dùng tới lúc có mạng.
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== STATIC_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

async function handleNavigation(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const offline = await caches.match(OFFLINE_URL, { cacheName: STATIC_CACHE });
    if (offline) return offline;
    throw error;
  }
}

async function handleStaticAsset(request) {
  const cached = await caches.match(request, { cacheName: STATIC_CACHE });
  if (cached) return cached;
  const response = await fetch(request);
  if (isCacheableResponse(response)) {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Dữ liệu sức khoẻ cá nhân: không bao giờ chặn hay cache.
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;
  // Luồng RSC của Next mang dữ liệu trang theo người dùng: để mạng xử lý.
  if (request.headers.has("RSC") || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (CACHEABLE_PATH.test(url.pathname)) {
    event.respondWith(handleStaticAsset(request));
  }
});
