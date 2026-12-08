"use client";

import { useRef, useState, type ReactNode } from "react";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { AdminPageLayout } from "@/components/admin/admin-page-layout";
import type { MemberSummary } from "@/components/admin/admin-types";
import { CreateMemberForm, type CreateMemberFormState } from "@/components/admin/create-member-form";
import { MemberList, type MemberListState } from "@/components/admin/member-list";
import { ADMIN_MESSAGES } from "@/components/admin/admin-messages";
import { AUTH_MESSAGES } from "@/components/auth/auth-messages";
import { Card } from "@/components/ui/card";

/*
 * Mẫu tĩnh cho trang thử. Đối tượng trạng thái khai báo một lần ở mức tệp để giữ tham chiếu ổn
 * định; bấm nút trong mẫu không gửi gì đi.
 */
const noop = () => {};
// Thời gian giả lập một lần gọi mạng, chỉ cho trang thử.
const DEMO_DELAY_MS = 1200;

const ADMIN: MemberSummary = {
  id: "u-thien",
  name: "Nguyễn Văn Thiện",
  email: "thien.nguyen@kinetiq.local",
  role: "admin",
  mustChangePassword: false,
  createdAt: "2026-11-14T02:00:00.000Z",
};
const LAN: MemberSummary = {
  id: "u-lan",
  name: "Trần Thị Lan",
  email: "lan.tran@kinetiq.local",
  role: "member",
  mustChangePassword: false,
  createdAt: "2026-12-07T01:15:00.000Z",
};
const KHOI: MemberSummary = {
  id: "u-khoi",
  name: "Nguyễn Minh Khôi",
  email: "khoi.nguyen@kinetiq.local",
  role: "member",
  mustChangePassword: true,
  createdAt: "2026-12-07T08:40:00.000Z",
};
const FAMILY = [ADMIN, LAN, KHOI];
const SAMPLE_PASSWORD = "kq7m-tr4x-p9bz";

/** Một mẫu: chú thích trạng thái ở trên, thành phần ở dưới. `id` để chụp ảnh từng trạng thái. */
function Demo({ id, caption, code, children }: { id: string; caption: string; code?: string; children: ReactNode }) {
  return (
    <figure id={id} className="flex min-w-0 flex-col gap-2">
      <figcaption className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-footnote font-semibold text-text">{caption}</span>
        {code ? <code className="font-numeric text-caption break-all text-text-subtle">{code}</code> : null}
      </figcaption>
      {children}
    </figure>
  );
}

/* ---------- Bố cục /quan-tri, bản chạy được ---------- */

/** Bản thật: tạo người mới thì thêm vào danh sách và nổi dòng đó; email đã có thì báo EMAIL_TAKEN. */
export function LiveAdminDemo() {
  const [formState, setFormState] = useState<CreateMemberFormState>({ kind: "idle" });
  const [members, setMembers] = useState(FAMILY);
  const [highlightId, setHighlightId] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listState: MemberListState = { kind: "ready", members };

  return (
    <Demo id="mau-trang" caption="Thử bản thật" code="email đã có → email-taken">
      <Card variant="outline" className="px-4 py-6">
        <AdminPageLayout
          headingLevel={3}
          createMember={
            <CreateMemberForm
              headingLevel={3}
              state={formState}
              onSubmit={(values) => {
                setFormState({ kind: "submitting" });
                if (timer.current) clearTimeout(timer.current);
                timer.current = setTimeout(() => {
                  const email = values.email.toLowerCase();
                  if (members.some((member) => member.email === email)) {
                    setFormState({ kind: "email-taken" });
                    return;
                  }
                  const created: MemberSummary = {
                    id: `u-${Date.now()}`,
                    name: values.name,
                    email,
                    role: "member",
                    mustChangePassword: true,
                    createdAt: new Date().toISOString(),
                  };
                  setMembers((current) => [...current, created]);
                  setHighlightId(created.id);
                  setFormState({ kind: "success", member: created });
                }, DEMO_DELAY_MS);
              }}
            />
          }
          memberList={<MemberList headingLevel={3} state={listState} highlightId={highlightId} />}
        />
      </Card>
    </Demo>
  );
}

/* ---------- Thêm thành viên ---------- */

const FORM_SAMPLES: {
  id: string;
  caption: string;
  code: string;
  state: CreateMemberFormState;
  values?: { name?: string; email?: string; temporaryPassword?: string };
}[] = [
  { id: "tao-mac-dinh", caption: "Mặc định", code: "idle", state: { kind: "idle" } },
  {
    id: "tao-da-dien",
    caption: "Đã điền, mật khẩu tạm đạt quy tắc",
    code: "idle",
    state: { kind: "idle" },
    values: { name: "Trần Thị Lan", email: "lan.tran@kinetiq.local", temporaryPassword: SAMPLE_PASSWORD },
  },
  {
    id: "tao-dang-gui",
    caption: "Đang gửi",
    code: "submitting",
    state: { kind: "submitting" },
    values: { name: "Trần Thị Lan", email: "lan.tran@kinetiq.local", temporaryPassword: SAMPLE_PASSWORD },
  },
  {
    id: "tao-loi-truong",
    caption: "Lỗi từng trường",
    code: "validation-failed, fields",
    state: {
      kind: "validation-failed",
      fields: { name: ADMIN_MESSAGES.nameRequired, email: ADMIN_MESSAGES.emailInvalid, temporaryPassword: AUTH_MESSAGES.temporaryPasswordRequired },
    },
    values: { email: "lan.tran@" },
  },
  {
    id: "tao-email-trung",
    caption: "Email đã có tài khoản",
    code: "email-taken (409 EMAIL_TAKEN)",
    state: { kind: "email-taken" },
    values: { name: "Trần Thị Lan", email: "lan.tran@kinetiq.local", temporaryPassword: SAMPLE_PASSWORD },
  },
  {
    id: "tao-mat-khau-yeu",
    caption: "Mật khẩu tạm yếu",
    code: "weak-password",
    state: { kind: "weak-password" },
    values: { name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local", temporaryPassword: "khoi2026" },
  },
  {
    id: "tao-mat-mang",
    caption: "Mất mạng",
    code: "offline",
    state: { kind: "offline" },
    values: { name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local", temporaryPassword: SAMPLE_PASSWORD },
  },
  {
    id: "tao-may-chu-loi",
    caption: "Máy chủ lỗi",
    code: "unavailable",
    state: { kind: "unavailable" },
    values: { name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local", temporaryPassword: SAMPLE_PASSWORD },
  },
  {
    id: "tao-khong-du-quyen",
    caption: "Không đủ quyền (phiên đã mất quyền Admin)",
    code: "forbidden",
    state: { kind: "forbidden" },
    values: { name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local", temporaryPassword: SAMPLE_PASSWORD },
  },
  {
    id: "tao-thanh-cong",
    caption: "Thành công",
    code: "success",
    state: { kind: "success", member: { name: LAN.name, email: LAN.email } },
    values: { temporaryPassword: SAMPLE_PASSWORD },
  },
];

export function CreateMemberDemos() {
  return FORM_SAMPLES.map(({ id, caption, code, state, values }) => (
    <Demo key={id} id={`mau-${id}`} caption={caption} code={code}>
      <CreateMemberForm headingLevel={3} state={state} defaultValues={values} onSubmit={noop} />
    </Demo>
  ));
}

/* ---------- Danh sách thành viên ---------- */

const LIST_SAMPLES: { id: string; caption: string; code: string; state: MemberListState; highlightId?: string }[] = [
  { id: "ds-day-du", caption: "Đủ ba tài khoản", code: "ready", state: { kind: "ready", members: FAMILY } },
  {
    id: "ds-vua-them",
    caption: "Mục mới tạo có điểm nhấn",
    code: "ready, highlightId",
    state: { kind: "ready", members: FAMILY },
    highlightId: KHOI.id,
  },
  { id: "ds-dang-tai", caption: "Đang tải", code: "loading", state: { kind: "loading" } },
  { id: "ds-rong", caption: "Rỗng, chỉ có Admin", code: "ready, 1 tài khoản", state: { kind: "ready", members: [ADMIN] } },
  { id: "ds-loi", caption: "Lỗi tải", code: "error", state: { kind: "error" } },
  { id: "ds-dang-thu-lai", caption: "Đang thử lại", code: "error, retrying", state: { kind: "error", retrying: true } },
];

export function MemberListDemos() {
  return LIST_SAMPLES.map(({ id, caption, code, state, highlightId }) => (
    <Demo key={id} id={`mau-${id}`} caption={caption} code={code}>
      <MemberList headingLevel={3} state={state} highlightId={highlightId} onRetry={noop} />
    </Demo>
  ));
}

/* ---------- Không có quyền ---------- */

export function ForbiddenDemo() {
  return (
    <Demo id="mau-khong-quyen" caption="Thành viên mở /quan-tri" code="role: member">
      <Card variant="outline" className="px-4 py-2">
        <AdminForbidden headingLevel={3} />
      </Card>
    </Demo>
  );
}
