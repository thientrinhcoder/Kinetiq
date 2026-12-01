// Đăng ký service worker `public/sw.js`.

export const SERVICE_WORKER_URL = "/sw.js";

export interface RegistrationEnvironment {
  readonly nodeEnv: string | undefined;
  /** `NEXT_PUBLIC_KINETIQ_SW_DEV`; chỉ "1" bật SW khi chạy `next dev`. */
  readonly devFlag: string | undefined;
  readonly hasServiceWorker: boolean;
  readonly isSecureContext: boolean;
}

/** SW chỉ chạy ở bản production (hoặc dev có cờ), và chỉ trong ngữ cảnh an toàn. */
export function shouldRegisterServiceWorker(env: RegistrationEnvironment): boolean {
  if (!env.hasServiceWorker || !env.isSecureContext) return false;
  return env.nodeEnv === "production" || env.devFlag === "1";
}

/** Đăng ký sau sự kiện `load` để không tranh tài nguyên với lần vẽ đầu. Trả về hàm huỷ. */
export function registerServiceWorkerAfterLoad(): () => void {
  const register = () => {
    navigator.serviceWorker
      .register(SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" })
      .catch((error: unknown) => {
        console.warn("Không đăng ký được service worker", error);
      });
  };

  if (document.readyState === "complete") {
    register();
    return () => {};
  }
  window.addEventListener("load", register, { once: true });
  return () => window.removeEventListener("load", register);
}
