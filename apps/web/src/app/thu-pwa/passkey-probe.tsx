"use client";

import { useEffect, useState } from "react";
import { ProbeCard, ProbeList, ProbeNote, UNAVAILABLE } from "./probe-ui";

interface PasskeyResults {
  readonly hasPublicKeyCredential: string;
  readonly platformAuthenticator: string;
  readonly conditionalMediation: string;
  readonly clientCapabilities: string;
}

type PublicKeyCredentialStatic = typeof PublicKeyCredential & {
  getClientCapabilities?: () => Promise<Record<string, boolean>>;
};

async function check(label: string, run: (() => Promise<unknown>) | undefined): Promise<string> {
  if (!run) return `Không có ${label}`;
  try {
    const result = await run();
    if (result === true) return "Có (true)";
    if (result === false) return "Không (false)";
    return typeof result === "string" ? result : JSON.stringify(result);
  } catch (error) {
    return `Lỗi: ${error instanceof Error ? error.message : String(error)}`;
  }
}

// Chỉ hỏi khả năng; tạo và dùng passkey thật ở màn /dang-nhap và mục Passkey của /toi.
async function probePasskey(): Promise<PasskeyResults> {
  if (typeof window.PublicKeyCredential === "undefined") {
    const missing = "Không kiểm được (thiếu PublicKeyCredential)";
    return {
      hasPublicKeyCredential: "Không",
      platformAuthenticator: missing,
      conditionalMediation: missing,
      clientCapabilities: missing,
    };
  }
  const credential = window.PublicKeyCredential as PublicKeyCredentialStatic;
  const [platformAuthenticator, conditionalMediation, clientCapabilities] = await Promise.all([
    check("isUserVerifyingPlatformAuthenticatorAvailable", () =>
      credential.isUserVerifyingPlatformAuthenticatorAvailable(),
    ),
    check(
      "isConditionalMediationAvailable",
      credential.isConditionalMediationAvailable ? () => credential.isConditionalMediationAvailable() : undefined,
    ),
    check(
      "getClientCapabilities",
      credential.getClientCapabilities
        ? async () => {
            const capabilities = (await credential.getClientCapabilities?.()) ?? {};
            const enabled = Object.entries(capabilities).filter(([, value]) => value).map(([key]) => key);
            return enabled.length > 0 ? enabled.join(", ") : "không có khả năng nào";
          }
        : undefined,
    ),
  ]);
  return { hasPublicKeyCredential: "Có", platformAuthenticator, conditionalMediation, clientCapabilities };
}

export function PasskeyProbe() {
  const [results, setResults] = useState<PasskeyResults | null>(null);

  useEffect(() => {
    let cancelled = false;
    void probePasskey().then((value) => {
      if (!cancelled) setResults(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <ProbeCard id="thu-passkey" title="Passkey">
      <ProbeList
        rows={[
          { label: "PublicKeyCredential", value: results?.hasPublicKeyCredential ?? UNAVAILABLE },
          {
            label: "Có trình xác thực trên máy (Face ID/Touch ID)",
            value: results?.platformAuthenticator ?? UNAVAILABLE,
          },
          { label: "Tự gợi ý passkey trong ô nhập (conditional mediation)", value: results?.conditionalMediation ?? UNAVAILABLE },
          { label: "getClientCapabilities", value: results?.clientCapabilities ?? UNAVAILABLE },
        ]}
      />
      <ProbeNote>
        Khối này chỉ hỏi khả năng của trình duyệt. Thêm passkey thật ở mục Passkey của trang Tôi (hoặc
        banner trên màn Hôm nay với Admin), rồi đăng nhập bằng passkey ở màn Đăng nhập. Passkey cần HTTPS
        và tên miền khớp rpID; qua http://&lt;ip&gt; các dòng trên sẽ báo không có.
      </ProbeNote>
    </ProbeCard>
  );
}
