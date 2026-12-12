"use client";

import type { MemberInvite, MemberSummary } from "@kinetiq/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { AdminPageLayout } from "@/components/admin/admin-page-layout";
import type { CreateMemberValues } from "@/components/admin/admin-types";
import { CreateMemberForm, type CreateMemberFormState } from "@/components/admin/create-member-form";
import { MemberList, type MemberListState, type MemberReissueState } from "@/components/admin/member-list";
import {
  createMember,
  createMemberFailureKind,
  issueInviteFailureKind,
  issueMemberInvite,
  listMembers,
  memberListFailureKind,
} from "@/lib/auth/members";
import { useSession } from "@/lib/auth/session-context";
import type { ListMembersResult } from "@/lib/auth/types";

/** Mỗi trạng thái một đối tượng cố định: biểu mẫu so tham chiếu để biết trạng thái vừa đổi. */
const FORM_STATES = {
  idle: { kind: "idle" },
  submitting: { kind: "submitting" },
  "email-taken": { kind: "email-taken" },
  forbidden: { kind: "forbidden" },
  offline: { kind: "offline" },
  unavailable: { kind: "unavailable" },
} as const satisfies Record<string, CreateMemberFormState>;

const LIST_LOADING: MemberListState = { kind: "loading" };
const LIST_ERROR: MemberListState = { kind: "error" };
const LIST_RETRYING: MemberListState = { kind: "error", retrying: true };

function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * Màn `/quan-tri`. `AuthGate` đã chặn người chưa đăng nhập và người phải đổi mật khẩu; ở đây chỉ
 * còn phân quyền: Thành viên thấy trang không có quyền và danh sách không được tải.
 */
export function AdminScreen() {
  const { session } = useSession();
  if (session.status !== "authenticated") return null;
  if (session.user.role !== "admin") return <AdminForbidden />;
  return <AdminMembers />;
}

/** Phần của Admin: thêm thành viên và danh sách tài khoản. */
function AdminMembers() {
  const { refresh } = useSession();
  const [listState, setListState] = useState<MemberListState>(LIST_LOADING);
  const [formState, setFormState] = useState<CreateMemberFormState>(FORM_STATES.idle);
  const [highlightId, setHighlightId] = useState<string>();
  const [reissue, setReissue] = useState<MemberReissueState>();
  // Mốc so hạn link mời; cập nhật mỗi lần danh sách đổi để "Link hết hạn" đúng sau khi để trang lâu.
  const [now, setNow] = useState(() => Date.now());
  // Máy chủ báo không còn quyền Admin (vai trò đổi khi phiên cũ còn giữ): thay cả trang.
  const [forbidden, setForbidden] = useState(false);
  const listRef = useRef(listState);
  useEffect(() => {
    listRef.current = listState;
  }, [listState]);

  const applyList = useCallback(
    (result: ListMembersResult) => {
      if (result.kind === "listed") {
        setNow(Date.now());
        setListState({ kind: "ready", members: result.users });
        return;
      }
      const failure = memberListFailureKind(result);
      if (failure === "forbidden") setForbidden(true);
      else if (failure === "session-ended") void refresh();
      else setListState(LIST_ERROR);
    },
    [refresh],
  );

  useEffect(() => {
    let cancelled = false;
    void listMembers().then((result) => {
      if (!cancelled) applyList(result);
    });
    return () => {
      cancelled = true;
    };
  }, [applyList]);

  const reload = async () => {
    setListState((current) => (current.kind === "error" ? LIST_RETRYING : LIST_LOADING));
    applyList(await listMembers());
  };

  const handleCreate = async (values: CreateMemberValues) => {
    if (isOffline()) {
      setFormState(FORM_STATES.offline);
      return;
    }
    setFormState(FORM_STATES.submitting);
    const result = await createMember(values);
    if (result.kind === "created") {
      showCreated(result.user, result.invite);
      return;
    }
    const failure = createMemberFailureKind(result);
    if (failure === "session-ended") {
      await refresh();
      return;
    }
    if (failure === "validation-failed") {
      const fields = result.kind === "validation-failed" ? result.fields : {};
      setFormState({ kind: "validation-failed", fields: Object.keys(fields).length > 0 ? fields : undefined });
      return;
    }
    setFormState(FORM_STATES[failure]);
  };

  /** Thay dòng của một tài khoản bằng bản máy chủ vừa trả (passkey, link mời mới). */
  const replaceMember = (user: MemberSummary) => {
    setNow(Date.now());
    setListState((current) =>
      current.kind === "ready"
        ? { kind: "ready", members: current.members.map((member) => (member.id === user.id ? user : member)) }
        : current,
    );
  };

  const handleReissue = async (memberId: string) => {
    if (reissue?.kind === "submitting") return;
    if (isOffline()) {
      setReissue({ memberId, kind: "offline" });
      return;
    }
    setReissue({ memberId, kind: "submitting" });
    const result = await issueMemberInvite(memberId);
    if (result.kind === "issued") {
      setReissue({ memberId, kind: "issued", invite: result.invite });
      replaceMember(result.user);
      return;
    }
    const failure = issueInviteFailureKind(result);
    if (failure === "session-ended") {
      setReissue(undefined);
      await refresh();
      return;
    }
    if (failure === "forbidden") {
      setForbidden(true);
      return;
    }
    setReissue({ memberId, kind: failure });
  };

  const showCreated = (user: MemberSummary, invite: MemberInvite) => {
    setFormState({ kind: "success", member: { name: user.name, email: user.email }, invite });
    setHighlightId(user.id);
    setNow(Date.now());
    if (listRef.current.kind === "ready") {
      // Máy chủ xếp Admin trước rồi theo ngày tạo tăng dần, nên người mới luôn ở cuối.
      setListState((current) =>
        current.kind === "ready"
          ? { kind: "ready", members: [...current.members.filter((member) => member.id !== user.id), user] }
          : current,
      );
    } else {
      // Danh sách đang lỗi hoặc đang tải: tải lại để có cả người vừa thêm.
      void reload();
    }
  };

  if (forbidden) return <AdminForbidden />;

  return (
    <AdminPageLayout
      createMember={<CreateMemberForm state={formState} onSubmit={(values) => void handleCreate(values)} />}
      memberList={
        <MemberList
          state={listState}
          now={now}
          reissue={reissue}
          onReissue={(memberId) => void handleReissue(memberId)}
          highlightId={highlightId}
          onRetry={() => void reload()}
        />
      }
    />
  );
}
