"use client";

import type { LabResult } from "@kinetiq/contracts";
import { SearchX, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { toVnDateKey } from "@/lib/format";
import { LabErrorSummary } from "../lab-error-summary";
import { LabRowFields } from "../lab-row-fields";
import {
  buildUpdatePatch,
  hasErrors,
  mapApiFieldErrors,
  NAME_MAX_LENGTH,
  NO_ERRORS,
  ROW_FIELDS,
  rowFromResult,
  summarizeErrors,
  validateForm,
  visitFieldId,
  type LabFormErrors,
  type LabRowState,
  type LabVisitState,
  type VisitField,
} from "../lab-results-form-state";
import { labResultsHref } from "../lab-results-links";
import { analyteDisplayName, formatLocalDate } from "../lab-results-logic";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; result: LabResult }
  | { status: "not-found" }
  | { status: "error" };

type Banner = { title: string; description: string };

function FormSkeleton() {
  return (
    <LoadingState title="Đang tải kết quả…">
      <Card className="gap-5 p-4">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} shape="block" className="h-19" />
        ))}
      </Card>
    </LoadingState>
  );
}

function NotFound({ scenario }: { scenario?: MockScenario }) {
  return (
    <EmptyState
      layout="page"
      icon={<SearchX strokeWidth={1.75} />}
      title="Không tìm thấy kết quả này"
      description="Kết quả có thể đã bị xoá trên máy khác."
      action={
        <Link href={labResultsHref(scenario)} className={buttonVariants({ variant: "secondary" })}>
          Về Kết quả xét nghiệm
        </Link>
      }
    />
  );
}

function EditBody({
  result,
  scenario,
  onGone,
}: {
  result: LabResult;
  scenario?: MockScenario;
  /** Máy chủ báo 404: dòng đã bị xoá ở nơi khác. */
  onGone: () => void;
}) {
  const router = useRouter();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const today = useMemo(() => toVnDateKey(new Date()), []);
  const listHref = labResultsHref(scenario);

  const [visit, setVisit] = useState<LabVisitState>({ measuredOn: result.measuredOn, labName: result.labName ?? "" });
  const [row, setRow] = useState<LabRowState>(() => rowFromResult(result));
  const [errors, setErrors] = useState<LabFormErrors>(NO_ERRORS);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [focusTick, setFocusTick] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const busy = saving || deleting;

  useEffect(() => {
    if (focusTick === 0) return;
    (summaryRef.current ?? bannerRef.current)?.focus();
  }, [focusTick]);

  const updateVisit = (field: VisitField, value: string) => {
    if (busy) return;
    setVisit((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (current.visit[field] === undefined) return current;
      const nextVisit = { ...current.visit };
      delete nextVisit[field];
      return { ...current, visit: nextVisit };
    });
  };

  const updateRow = (next: LabRowState) => {
    if (busy) return;
    setRow(next);
    setErrors((current) => {
      const rowErrors = current.rows[next.key];
      if (!rowErrors) return current;
      const remaining = { ...rowErrors };
      for (const field of ROW_FIELDS) {
        if (row[field] !== next[field]) delete remaining[field];
      }
      return { ...current, rows: { ...current.rows, [next.key]: remaining } };
    });
  };

  const fail = (nextBanner: Banner | null, nextErrors: LabFormErrors) => {
    setBanner(nextBanner);
    setErrors(nextErrors);
    setFocusTick((tick) => tick + 1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    const clientErrors = validateForm(visit, [row], today);
    if (hasErrors(clientErrors)) {
      fail(null, clientErrors);
      return;
    }

    const patch = buildUpdatePatch(result, visit, row);
    if (Object.keys(patch).length === 0) {
      // Không đổi gì: không gọi API, không có dải "Đã lưu".
      router.push(listHref);
      return;
    }

    setSaving(true);
    setBanner(null);
    setErrors(NO_ERRORS);
    try {
      await dataSource.updateLabResult(result.id, patch);
      const name = analyteDisplayName({ analyte: row.analyte === "" ? result.analyte : row.analyte, name: row.name });
      router.push(labResultsHref(scenario, { kind: "updated", name }));
    } catch (error) {
      setSaving(false);
      if (!isApiClientError(error)) {
        fail({ title: "Chưa lưu được thay đổi", description: "Đã có lỗi xảy ra. Kết quả của bạn chưa thay đổi, hãy thử lại." }, NO_ERRORS);
        return;
      }
      if (error.kind === "unauthorized") {
        void refresh();
        return;
      }
      if (error.status === 404) {
        onGone();
        return;
      }
      if (error.status === 400 && error.details.length > 0) {
        fail(null, mapApiFieldErrors(error.details, [row]));
        return;
      }
      fail(
        {
          title: "Chưa lưu được thay đổi",
          description:
            error.kind === "network"
              ? "Không kết nối được máy chủ Kinetiq. Kết quả của bạn chưa thay đổi, hãy thử lại."
              : `${error.userMessage} Kết quả của bạn chưa thay đổi.`,
        },
        NO_ERRORS,
      );
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await dataSource.deleteLabResult(result.id);
      router.push(
        labResultsHref(scenario, {
          kind: "deleted",
          name: analyteDisplayName(result),
          measuredOn: result.measuredOn,
        }),
      );
    } catch (error) {
      setDeleting(false);
      setConfirmingDelete(false);
      if (isApiClientError(error) && error.kind === "unauthorized") {
        void refresh();
        return;
      }
      if (isApiClientError(error) && error.status === 404) {
        onGone();
        return;
      }
      fail(
        {
          title: "Chưa xoá được kết quả",
          description: "Không kết nối được máy chủ Kinetiq. Kết quả của bạn chưa thay đổi, hãy thử lại.",
        },
        NO_ERRORS,
      );
    }
  };

  const summary = summarizeErrors(errors, [row]);
  const hasSummary = summary.length > 0 || errors.unmapped.length > 0;
  const displayName = analyteDisplayName(result);

  return (
    <>
      <form noValidate aria-label="Sửa kết quả xét nghiệm" onSubmit={(event) => void handleSubmit(event)}>
        <Card className="gap-4 p-4">
          {hasSummary ? (
            <LabErrorSummary
              entries={summary}
              unmapped={errors.unmapped}
              outcome="Kết quả của bạn chưa thay đổi."
              summaryRef={summaryRef}
            />
          ) : null}
          {banner ? (
            <div ref={bannerRef} tabIndex={-1} className="outline-none">
              <ErrorState layout="banner" title={banner.title} description={banner.description} />
            </div>
          ) : null}

          <TextField
            id={visitFieldId("measuredOn")}
            type="date"
            label="Ngày đo"
            required
            max={today}
            error={errors.visit.measuredOn}
            hint="Đổi ngày hoặc nơi khám sẽ chuyển kết quả này sang lần khám khác."
            value={visit.measuredOn}
            readOnly={busy}
            onChange={(event) => updateVisit("measuredOn", event.target.value)}
          />
          <TextField
            id={visitFieldId("labName")}
            label="Nơi khám"
            autoComplete="off"
            maxLength={NAME_MAX_LENGTH}
            error={errors.visit.labName}
            value={visit.labName}
            readOnly={busy}
            onChange={(event) => updateVisit("labName", event.target.value)}
          />

          <LabRowFields row={row} errors={errors.rows[row.key] ?? {}} readOnly={busy} onChange={updateRow} />

          {result.source === "photo" ? (
            <p className="text-caption text-text-subtle">Nhập từ ảnh phiếu khám.</p>
          ) : null}

          <div className="flex flex-col gap-2">
            <Button type="submit" loading={saving} loadingText="Đang lưu…" disabled={deleting} className="w-full">
              Lưu thay đổi
            </Button>
            <Link
              href={listHref}
              aria-disabled={busy || undefined}
              className={buttonVariants({ variant: "ghost", className: "w-full" })}
            >
              Huỷ
            </Link>
          </div>
          <div className="mt-6">
            <Button
              variant="danger"
              icon={<Trash2 />}
              disabled={busy}
              onClick={() => setConfirmingDelete(true)}
              className="w-full"
            >
              Xoá kết quả này
            </Button>
          </div>
        </Card>
      </form>

      {confirmingDelete ? (
        <ConfirmSheet
          title={`Xoá kết quả ${displayName} ngày ${formatLocalDate(result.measuredOn)}?`}
          description="Kết quả đã xoá không khôi phục được."
          confirmLabel="Xoá kết quả"
          confirmVariant="danger"
          cancelLabel="Giữ lại"
          busy={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setConfirmingDelete(false)}
        />
      ) : null}
    </>
  );
}

/**
 * Trang sửa một dòng: tải danh sách rồi tìm dòng theo `id` (API chưa có đọc một dòng), cho sửa ngày đo,
 * nơi khám và các ô của dòng. Chỉ gửi trường đã đổi bằng `PATCH`; xoá có xác nhận bằng `DELETE`.
 */
export function LabResultEditForm({ id, scenario }: { id: string; scenario?: MockScenario }) {
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    dataSource.getLabResults().then(
      (results) => {
        if (cancelled) return;
        const result = results.find((candidate) => candidate.id === id);
        setLoad(result ? { status: "ready", result } : { status: "not-found" });
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setLoad({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource, id, attempt, refresh]);

  if (load.status === "loading") return <FormSkeleton />;
  if (load.status === "not-found") return <NotFound scenario={scenario} />;
  if (load.status === "error") {
    return (
      <ErrorState
        layout="section"
        title="Không tải được kết quả này"
        onRetry={() => {
          setLoad({ status: "loading" });
          setAttempt((value) => value + 1);
        }}
      />
    );
  }
  return <EditBody result={load.result} scenario={scenario} onGone={() => setLoad({ status: "not-found" })} />;
}
