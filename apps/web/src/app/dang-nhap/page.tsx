import type { Metadata } from "next";
import { REASON_PARAM, SESSION_EXPIRED_REASON } from "@/lib/auth/route-guard";
import { LoginScreen } from "./login-screen";

export const metadata: Metadata = { title: "Đăng nhập" };

export default async function SignInPage({ searchParams }: PageProps<"/dang-nhap">) {
  const raw = (await searchParams)[REASON_PARAM];
  const reason = Array.isArray(raw) ? raw[0] : raw;
  // `?ly-do=het-phien`: bị đưa về vì phiên đã hết.
  return <LoginScreen sessionExpired={reason === SESSION_EXPIRED_REASON} />;
}
