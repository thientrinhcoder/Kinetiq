import type { Metadata } from "next";
import { AdminScreen } from "./admin-screen";

export const metadata: Metadata = { title: "Quản trị gia đình" };

export default function AdminPage() {
  return <AdminScreen />;
}
