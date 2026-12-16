"use client";

import type { Profile } from "@kinetiq/contracts";
import { CircleCheck, FlaskConical, Info, Pencil, Scale, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button-variants";
import { IconButton } from "@/components/ui/icon-button";
import { ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import {
  buildProfileRows,
  MISSING_PROFILE_HINT,
  needsBirthYearOrSex,
  NOT_ENTERED,
  savedProfileMessage,
} from "./health-profile-copy";
import {
  BODY_MEASUREMENTS_PATH,
  currentVnYear,
  LAB_RESULTS_PATH,
  profileEditHref,
  profileHomeHref,
  type SavedProfileNotice,
} from "./health-profile-links";
import { SafetyProfileSection } from "./safety-profile-section";

type CardState = { status: "loading" } | { status: "ready"; profile: Profile } | { status: "error" };

function ProfileSkeleton() {
  return (
    <LoadingState title="Đang tải hồ sơ sức khoẻ…" className="border-t border-border">
      <div className="divide-y divide-border">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="w-2/5" />
              <Skeleton className="w-1/4" />
            </div>
            <Skeleton className="h-3.25 w-4/5" />
          </div>
        ))}
      </div>
    </LoadingState>
  );
}

function SavedStrip({ notice, onClose }: { notice: SavedProfileNotice; onClose: () => void }) {
  return (
    <div role="status" className="mx-4 mb-3 flex items-start gap-2 rounded-md bg-surface-raised py-1 pr-1 pl-3">
      <CircleCheck aria-hidden="true" className="my-3 size-5 shrink-0 text-success" />
      <p className="my-3 min-w-0 flex-1 text-footnote text-text">{savedProfileMessage(notice.recalculating)}</p>
      <IconButton label="Đóng thông báo" icon={<X />} onClick={onClose} />
    </div>
  );
}

/**
 * Thẻ "Hồ sơ sức khoẻ" trên `/toi`: tám dòng đọc từ `GET /api/me/profile`, một liên kết **Sửa** cho cả thẻ,
 * mục **Giới hạn khi tập** (hồ sơ an toàn) và hai dòng vào **Số đo cơ thể** và **Kết quả xét nghiệm**, hiện cả khi
 * hồ sơ không tải được.
 */
export function HealthProfileCard({
  scenario,
  savedNotice,
}: {
  scenario?: MockScenario;
  /** Có khi vừa quay về từ trang sửa (`?da-luu=ho-so`); tham số được gỡ khỏi địa chỉ sau lần hiện đầu. */
  savedNotice: SavedProfileNotice | null;
}) {
  const router = useRouter();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [state, setState] = useState<CardState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<SavedProfileNotice | null>(savedNotice);

  useEffect(() => {
    let cancelled = false;
    dataSource.getProfile().then(
      (profile) => {
        if (!cancelled) setState({ status: "ready", profile });
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource, attempt, refresh]);

  // Gỡ `?da-luu=ho-so` để tải lại trang không hiện dải lần nữa; dải vẫn ở lại vì đã nằm trong state.
  useEffect(() => {
    if (savedNotice) router.replace(profileHomeHref(scenario), { scroll: false });
  }, [savedNotice, router, scenario]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  };

  const year = currentVnYear();
  const rows = state.status === "ready" ? buildProfileRows(state.profile, year) : [];

  return (
    <section
      aria-labelledby="tieu-de-ho-so-suc-khoe"
      data-slot="health-profile"
      className="overflow-hidden rounded-lg bg-surface"
    >
      <div className="p-4 pb-3">
        <div className="flex min-w-0 items-start justify-between gap-3">
          <h2 id="tieu-de-ho-so-suc-khoe" className="min-w-0 py-2.5 text-headline">
            Hồ sơ sức khoẻ
          </h2>
          {state.status === "error" ? null : (
            <Link
              href={profileEditHref(scenario)}
              aria-label="Sửa hồ sơ sức khoẻ"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Pencil aria-hidden="true" />
              Sửa
            </Link>
          )}
        </div>
        <p className="mt-1 text-footnote text-text-muted">
          Chỉ bạn sửa được hồ sơ này. Kinetiq dùng nó để tính điểm và khuyến nghị cho đúng với bạn.
        </p>
        {state.status === "ready" && needsBirthYearOrSex(state.profile) ? (
          <p className="mt-2 flex items-start gap-2 text-footnote text-text">
            <Info aria-hidden="true" className="mt-px size-4 shrink-0 text-text-muted" />
            {MISSING_PROFILE_HINT}
          </p>
        ) : null}
      </div>

      {notice ? <SavedStrip notice={notice} onClose={() => setNotice(null)} /> : null}

      {state.status === "loading" ? <ProfileSkeleton /> : null}
      {state.status === "error" ? (
        <div className="border-t border-border">
          <ErrorState
            layout="section"
            headingLevel={3}
            title="Không tải được hồ sơ sức khoẻ"
            onRetry={retry}
            className="rounded-none"
          />
        </div>
      ) : null}
      {state.status === "ready" ? (
        <dl className="divide-y divide-border border-t border-border">
          {rows.map((row) => (
            <div key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 px-4 py-3">
              <dt className="text-body text-text-muted">{row.label}</dt>
              {row.value === null ? (
                <dd className="text-body text-text-subtle">{NOT_ENTERED}</dd>
              ) : (
                <dd className="font-numeric text-headline text-text tabular-nums">{row.value}</dd>
              )}
              <dd className="col-span-2 text-footnote text-text-subtle">{row.explanation}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {/* Giới tính quyết định ô thai kỳ; hồ sơ chưa tải được thì vẫn hiện ô, API kiểm lại khi lưu. */}
      <SafetyProfileSection sex={state.status === "ready" ? state.profile.sex : null} />

      <ul aria-label="Số đo và xét nghiệm" className="divide-y divide-border border-t border-border">
        <li>
          <ListRow
            href={BODY_MEASUREMENTS_PATH}
            icon={<Scale />}
            title="Số đo cơ thể"
            description="Cân nặng, tỷ lệ mỡ, khối lượng cơ theo từng lần khám"
          />
        </li>
        <li>
          <ListRow
            href={LAB_RESULTS_PATH}
            icon={<FlaskConical />}
            title="Kết quả xét nghiệm"
            description="Nhập tay hoặc chụp phiếu khám"
          />
        </li>
      </ul>
    </section>
  );
}
