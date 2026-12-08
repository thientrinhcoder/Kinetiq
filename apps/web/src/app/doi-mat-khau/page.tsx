import type { Metadata } from "next";
import { ForcePasswordChangeScreen } from "./force-password-change-screen";

export const metadata: Metadata = { title: "Đặt mật khẩu mới" };

export default function ForcePasswordChangePage() {
  return <ForcePasswordChangeScreen />;
}
