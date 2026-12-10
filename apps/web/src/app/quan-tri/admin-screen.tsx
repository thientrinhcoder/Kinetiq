"use client";

import type { MemberSummary } from "@kinetiq/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { AdminForbidden } from "@/components/admin/admin-forbidden";
import { AdminPageLayout } from "@/components/admin/admin-page-layout";
import type { CreateMemberValues } from "@/components/admin/admin-types";
import { CreateMemberForm, type CreateMemberFormState } from "@/components/admin/create-member-form";
import { MemberList, type MemberListState } from "@/components/admin/member-list";
import {
  createMember,
  createMemberFailureKind,
  listMembers,
  memberListFailureKind,
} from "@/lib/auth/members";
import { useSession } from "@/lib/auth/session-context";
import type { ListMembersResult } from "@/lib/auth/types";

/** Mỗi trạng thái một đối tượng cố định: biểu mẫu so tham chiếu để biết trạng thái vừa đổi. */
const FORM_STATES = {
  idle: { kind: "idle" },
  submitting: { kind: "submitting" },
  "weak-password": { kind: "weak-password" },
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
  // Máy chủ báo không còn quyền Admin (vai trò đổi khi phiên cũ còn giữ): thay cả trang.
  const [forbidden, setForbidden] = useState(false);
  const listRef = useRef(listState);
  useEffect(() => {
    listRef.current = listState;
  }, [listState]);

  const applyList = useCallback(
    (result: ListMembersResult) => {
      if (result.kind === "listed") {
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
      showCreated(result.user);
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

  const showCreated = (user: MemberSummary) => {
    setFormState({ kind: "success", member: { name: user.name, email: user.email } });
    setHighlightId(user.id);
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
      memberList={<MemberList state={listState} highlightId={highlightId} onRetry={() => void reload()} />}
    />
  );
}
