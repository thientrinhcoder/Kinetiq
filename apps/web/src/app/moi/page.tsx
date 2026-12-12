import type { Metadata } from "next";
import { InviteScreen } from "./invite-screen";

export const metadata: Metadata = { title: "Link mời" };

export default function InvitePage() {
  return <InviteScreen />;
}
