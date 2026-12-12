"use client";

import { useRef, useState, type ReactNode } from "react";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { AdminPageLayout } from "@/components/admin/admin-page-layout";
import type { MemberInviteLink, MemberSummary } from "@/components/admin/admin-types";
import { CreateMemberForm, type CreateMemberFormState } from "@/components/admin/create-member-form";
import { MemberList, type MemberListState, type MemberReissueState } from "@/components/admin/member-list";
import { ADMIN_MESSAGES } from "@/components/admin/admin-messages";
import { Card } from "@/components/ui/card";

/*
 * Mẫu tĩnh cho trang thử. Đối tượng trạng thái khai báo một lần ở mức tệp để giữ tham chiếu ổn
 * định; bấm nút trong mẫu không gửi gì đi.
 */
const noop = () => {};
// Thời gian giả lập một lần gọi mạng, chỉ cho trang thử.
const DEMO_DELAY_MS = 1200;

/** Mốc giờ cố định của trang thử: 22:00 ngày 11/12/2026 giờ Việt Nam. */
const DEMO_NOW = Date.parse("2026-12-11T15:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

const ADMIN: MemberSummary = {
  id: "u-thien",
  name: "Nguyễn Văn Thiện",
  email: "thien.nguyen@kinetiq.local",
  role: "admin",
  mustChangePassword: false,
  hasPasskey: true,
  inviteExpiresAt: null,
  createdAt: "2026-11-14T02:00:00.000Z",
};
/** Đã mở link và tạo passkey. */
const LAN: MemberSummary = {
  id: "u-lan",
  name: "Trần Thị Lan",
  email: "lan.tran@kinetiq.local",
  role: "member",
  mustChangePassword: false,
  hasPasskey: true,
  inviteExpiresAt: null,
  createdAt: "2026-12-07T01:15:00.000Z",
};
/** Vừa được thêm, link còn hạn tới 21:40 ngày 12/12. */
const KHOI: MemberSummary = {
  id: "u-khoi",
  name: "Nguyễn Minh Khôi",
  email: "khoi.nguyen@kinetiq.local",
  role: "member",
  mustChangePassword: false,
  hasPasskey: false,
  inviteExpiresAt: "2026-12-12T14:40:00.000Z",
  createdAt: "2026-12-11T14:40:00.000Z",
};
/** Không mở link kịp: link đã quá hạn. */
const MAI: MemberSummary = {
  id: "u-mai",
  name: "Lê Thị Mai",
  email: "mai.le@kinetiq.local",
  role: "member",
  mustChangePassword: false,
  hasPasskey: false,
  inviteExpiresAt: "2026-12-09T03:20:00.000Z",
  createdAt: "2026-12-08T03:20:00.000Z",
};
/** Tài khoản cũ còn mật khẩu tạm, chưa đổi. */
const BINH: MemberSummary = {
  id: "u-binh",
  name: "Phạm Văn Bình",
  email: "binh.pham@kinetiq.local",
  role: "member",
  mustChangePassword: true,
  hasPasskey: false,
  inviteExpiresAt: null,
  createdAt: "2026-12-07T08:40:00.000Z",
};
const FAMILY = [ADMIN, LAN, BINH, MAI, KHOI];
const SAMPLE_INVITE: MemberInviteLink = {
  url: "https://kinetiq.rikkaus.capital/moi#q8Zt3VbN1xR7mK2pL9sW4yHc6Fj0Ud5Ga_EiOn-Te3A",
  expiresAt: "2026-12-12T15:00:00.000Z",
};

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
  const [reissue, setReissue] = useState<MemberReissueState>();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listState: MemberListState = { kind: "ready", members };

  return (
    <Demo id="mau-trang" caption="Thử bản thật" code="email đã có → email-taken; Tạo link mới → issued">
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
                  const createdAt = new Date(DEMO_NOW).toISOString();
                  const expiresAt = new Date(DEMO_NOW + DAY_MS).toISOString();
                  const created: MemberSummary = {
                    id: `u-${members.length + 1}`,
                    name: values.name,
                    email,
                    role: "member",
                    mustChangePassword: false,
                    hasPasskey: false,
                    inviteExpiresAt: expiresAt,
                    createdAt,
                  };
                  setMembers((current) => [...current, created]);
                  setHighlightId(created.id);
                  setFormState({
                    kind: "success",
                    member: created,
                    invite: { url: `${SAMPLE_INVITE.url.split("#")[0]}#mau-${created.id}`, expiresAt },
                  });
                }, DEMO_DELAY_MS);
              }}
            />
          }
          memberList={
            <MemberList
              headingLevel={3}
              state={listState}
              now={DEMO_NOW}
              highlightId={highlightId}
              reissue={reissue}
              onReissue={(memberId) => {
                setReissue({ memberId, kind: "submitting" });
                if (timer.current) clearTimeout(timer.current);
                timer.current = setTimeout(() => {
                  const expiresAt = new Date(DEMO_NOW + DAY_MS).toISOString();
                  setMembers((current) =>
                    current.map((member) => (member.id === memberId ? { ...member, inviteExpiresAt: expiresAt } : member)),
                  );
                  setReissue({ memberId, kind: "issued", invite: { ...SAMPLE_INVITE, expiresAt } });
                }, DEMO_DELAY_MS);
              }}
            />
          }
        />
      </Card>
    </Demo>
  );
}

/* ---------- Thêm thành viên ---------- */

const FILLED = { name: "Nguyễn Minh Khôi", email: "khoi.nguyen@kinetiq.local" };

const FORM_SAMPLES: {
  id: string;
  caption: string;
  code: string;
  state: CreateMemberFormState;
  values?: { name?: string; email?: string };
}[] = [
  { id: "tao-mac-dinh", caption: "Mặc định", code: "idle", state: { kind: "idle" } },
  { id: "tao-da-dien", caption: "Đã điền", code: "idle", state: { kind: "idle" }, values: FILLED },
  { id: "tao-dang-gui", caption: "Đang gửi", code: "submitting", state: { kind: "submitting" }, values: FILLED },
  {
    id: "tao-loi-truong",
    caption: "Lỗi từng trường",
    code: "validation-failed, fields",
    state: { kind: "validation-failed", fields: { name: ADMIN_MESSAGES.nameRequired, email: ADMIN_MESSAGES.emailInvalid } },
    values: { email: "khoi.nguyen@" },
  },
  {
    id: "tao-email-trung",
    caption: "Email đã có tài khoản",
    code: "email-taken (409 EMAIL_TAKEN)",
    state: { kind: "email-taken" },
    values: { name: "Trần Thị Lan", email: "lan.tran@kinetiq.local" },
  },
  { id: "tao-mat-mang", caption: "Mất mạng", code: "offline", state: { kind: "offline" }, values: FILLED },
  { id: "tao-may-chu-loi", caption: "Máy chủ lỗi", code: "unavailable", state: { kind: "unavailable" }, values: FILLED },
  {
    id: "tao-khong-du-quyen",
    caption: "Không đủ quyền (phiên đã mất quyền Admin)",
    code: "forbidden",
    state: { kind: "forbidden" },
    values: FILLED,
  },
  {
    id: "tao-thanh-cong",
    caption: "Thành công: link mời, Sao chép link, giờ hết hạn",
    code: "success (201, invite)",
    state: { kind: "success", member: { name: KHOI.name, email: KHOI.email }, invite: SAMPLE_INVITE },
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

const LIST_SAMPLES: {
  id: string;
  caption: string;
  code: string;
  state: MemberListState;
  highlightId?: string;
  reissue?: MemberReissueState;
  confirmingId?: string;
}[] = [
  {
    id: "ds-day-du",
    caption: "Có passkey, link chờ dùng, link hết hạn, mật khẩu tạm cũ",
    code: "ready",
    state: { kind: "ready", members: FAMILY },
  },
  {
    id: "ds-vua-them",
    caption: "Mục mới tạo có điểm nhấn",
    code: "ready, highlightId",
    state: { kind: "ready", members: FAMILY },
    highlightId: KHOI.id,
  },
  {
    id: "ds-xac-nhan",
    caption: "Bấm Tạo link mới: xác nhận, cảnh báo đăng xuất",
    code: "confirming",
    state: { kind: "ready", members: [ADMIN, MAI] },
    confirmingId: MAI.id,
  },
  {
    id: "ds-dang-tao-link",
    caption: "Đang tạo link mới",
    code: "reissue submitting",
    state: { kind: "ready", members: [ADMIN, MAI] },
    reissue: { memberId: MAI.id, kind: "submitting" },
  },
  {
    id: "ds-link-moi",
    caption: "Đã tạo link mới",
    code: "reissue issued (201)",
    state: { kind: "ready", members: [ADMIN, { ...MAI, inviteExpiresAt: SAMPLE_INVITE.expiresAt }] },
    reissue: { memberId: MAI.id, kind: "issued", invite: SAMPLE_INVITE },
  },
  {
    id: "ds-link-loi",
    caption: "Tạo link mới: không tìm thấy thành viên",
    code: "reissue member-not-found (404)",
    state: { kind: "ready", members: [ADMIN, MAI] },
    reissue: { memberId: MAI.id, kind: "member-not-found" },
  },
  { id: "ds-dang-tai", caption: "Đang tải", code: "loading", state: { kind: "loading" } },
  { id: "ds-rong", caption: "Rỗng, chỉ có Admin", code: "ready, 1 tài khoản", state: { kind: "ready", members: [ADMIN] } },
  { id: "ds-loi", caption: "Lỗi tải", code: "error", state: { kind: "error" } },
  { id: "ds-dang-thu-lai", caption: "Đang thử lại", code: "error, retrying", state: { kind: "error", retrying: true } },
];

export function MemberListDemos() {
  return LIST_SAMPLES.map(({ id, caption, code, state, highlightId, reissue, confirmingId }) => (
    <Demo key={id} id={`mau-${id}`} caption={caption} code={code}>
      <MemberList
        headingLevel={3}
        state={state}
        now={DEMO_NOW}
        highlightId={highlightId}
        reissue={reissue}
        onReissue={noop}
        defaultConfirmingId={confirmingId}
        onRetry={noop}
      />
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
