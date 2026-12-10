"use client";

import { Users } from "lucide-react";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { useSession } from "@/lib/auth/session-context";

export const ADMIN_PATH = "/quan-tri";

/** Lối vào `/quan-tri` trong `/toi`. Chỉ Admin thấy; dòng cao tối thiểu 56px. */
export function AdminLink() {
  const { session } = useSession();
  if (session.status !== "authenticated" || session.user.role !== "admin") return null;
  return (
    <ListGroup label="Quản trị">
      <li>
        <ListRow
          href={ADMIN_PATH}
          icon={<Users />}
          title="Quản trị gia đình"
          description="Thêm thành viên và xem tài khoản trong gia đình."
        />
      </li>
    </ListGroup>
  );
}
