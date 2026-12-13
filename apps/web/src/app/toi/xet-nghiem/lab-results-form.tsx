"use client";

import {
  LAB_ANALYTES,
  LAB_RESULTS_PER_REQUEST_MAX,
  OTHER_ANALYTE_LABEL,
  type LabResultSource,
} from "@kinetiq/contracts";
import { Plus, ScanEye, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ErrorState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { IconButton } from "@/components/ui/icon-button";
import { TextField } from "@/components/ui/text-field";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { toVnDateKey } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LabErrorSummary } from "./lab-error-summary";
import { LabRowFields } from "./lab-row-fields";
import {
  buildCreateRequest,
  emptyRow,
  hasErrors,
  initialFormState,
  mapApiFieldErrors,
  NAME_MAX_LENGTH,
  NO_ERRORS,
  ROW_FIELDS,
  rowFieldId,
  submitLabel,
  summarizeErrors,
  validateForm,
  visitFieldId,
  type LabFormErrors,
  type LabFormInitialValues,
  type LabRowState,
  type LabVisitState,
  type VisitField,
} from "./lab-results-form-state";
import { labResultsHref } from "./lab-results-links";
import { useLeaveGuard } from "./use-leave-guard";

/** Lời hộp xác nhận khi rời trang lúc còn dữ liệu chưa lưu. */
export interface LabLeaveConfirmCopy {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
}

const MANUAL_LEAVE_COPY: LabLeaveConfirmCopy = {
  title: "Bỏ các kết quả chưa lưu?",
  description: "Những số bạn vừa nhập sẽ mất.",
  confirmLabel: "Bỏ kết quả",
  cancelLabel: "Tiếp tục nhập",
};

export interface LabResultsFormProps {
  /** Nguồn ghi vào mỗi dòng: `manual` khi nhập tay, `photo` khi dữ liệu đến từ ảnh phiếu khám. */
  source: LabResultSource;
  /** Kịch bản dữ liệu mẫu (chế độ mock); chế độ api bỏ qua. */
  scenario?: MockScenario;
  /**
   * Giá trị điền sẵn, ví dụ kết quả đọc phiếu (`ExtractLabResultsResponse` khớp kiểu này). Chỉ đọc lúc
   * biểu mẫu mount; muốn điền lại thì đổi `key` của biểu mẫu. Dòng `confidence: "low"`, `value: null` hoặc
   * thiếu đơn vị được tô vàng; `rawText` hiện dưới dạng "Trên phiếu: …".
   */
  initialValues?: LabFormInitialValues;
  /** Coi dữ liệu là chưa lưu ngay từ đầu (màn soát: rời trang là mất kết quả đã đọc). Mặc định chỉ khi đã sửa. */
  startDirty?: boolean;
  /** Lời hộp xác nhận rời trang; mặc định là lời của nhập tay. */
  leaveConfirm?: LabLeaveConfirmCopy;
}

type Banner = { title: string; description: string };

const NETWORK_DESCRIPTION =
  "Không kết nối được máy chủ Kinetiq. Các số bạn nhập vẫn còn trên màn hình, hãy thử lưu lại.";

/**
 * Biểu mẫu nhiều dòng của một lần khám: ngày đo, nơi khám, các dòng chỉ số (thêm, bỏ, tối đa 40). Lưu bằng
 * `POST /api/me/lab-results`, xong thì về danh sách kèm dải "Đã lưu N kết quả…". Lỗi kiểm tra hiện trong khối
 * tóm tắt và dưới từng ô; lỗi 400 của API gắn vào ô theo `path` (`items.2.value` là dòng 3, ô Giá trị).
 */
export function LabResultsForm({
  source,
  scenario,
  initialValues,
  startDirty = false,
  leaveConfirm = MANUAL_LEAVE_COPY,
}: LabResultsFormProps) {
  const router = useRouter();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const today = useMemo(() => toVnDateKey(new Date()), []);
  const listHref = labResultsHref(scenario);

  // Trạng thái đầu tính một lần; `initialJson` để biết người dùng đã sửa gì chưa.
  const [initial] = useState(() => initialFormState(initialValues));
  const initialJson = useMemo(() => JSON.stringify(initial), [initial]);
  const [visit, setVisit] = useState<LabVisitState>(initial.visit);
  const [rows, setRows] = useState<LabRowState[]>(initial.rows);
  const [errors, setErrors] = useState<LabFormErrors>(NO_ERRORS);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [saving, setSaving] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [leaveTarget, setLeaveTarget] = useState<string | null>(null);
  // Mỗi lần gửi lỗi tăng một nấc để đưa focus vào khối tóm tắt hoặc dải lỗi, kể cả khi nội dung lỗi không đổi.
  const [focusTick, setFocusTick] = useState(0);
  // Ô cần nhận focus sau lần vẽ lại kế tiếp (dòng vừa thêm, hoặc tiêu đề dòng kế sau khi bỏ dòng).
  const pendingFocus = useRef<string | null>(null);
  const nextKey = useRef(initial.rows.length + 1);
  const summaryRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);

  // Màn soát: phiếu không đọc được ngày thì khối Lần khám tô vàng cho tới khi người dùng chọn ngày.
  const visitNeedsReview = initialValues?.measuredOn === null && visit.measuredOn === "";
  const dirty = startDirty || JSON.stringify({ visit, rows }) !== initialJson;
  const atMaxRows = rows.length >= LAB_RESULTS_PER_REQUEST_MAX;

  useEffect(() => {
    if (focusTick === 0) return;
    (summaryRef.current ?? bannerRef.current)?.focus();
  }, [focusTick]);

  useEffect(() => {
    const id = pendingFocus.current;
    if (!id) return;
    pendingFocus.current = null;
    const target = document.getElementById(id);
    target?.scrollIntoView({ block: "center" });
    target?.focus();
  }, [rows]);

  const requestLeave = useCallback((href: string) => setLeaveTarget(href), []);
  useLeaveGuard(dirty, requestLeave);

  const updateVisit = (field: VisitField, value: string) => {
    if (saving) return;
    setVisit((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (current.visit[field] === undefined) return current;
      const nextVisit = { ...current.visit };
      delete nextVisit[field];
      return { ...current, visit: nextVisit };
    });
  };

  const updateRow = (next: LabRowState) => {
    if (saving) return;
    const previous = rows.find((row) => row.key === next.key);
    setRows((current) => current.map((row) => (row.key === next.key ? next : row)));
    // Sửa ô nào thì lỗi của ô đó hết hiệu lực; lỗi các ô khác giữ tới lần gửi sau.
    if (!previous) return;
    setErrors((current) => {
      const rowErrors = current.rows[next.key];
      if (!rowErrors) return current;
      const remaining = { ...rowErrors };
      for (const field of ROW_FIELDS) {
        if (previous[field] !== next[field]) delete remaining[field];
      }
      return { ...current, rows: { ...current.rows, [next.key]: remaining } };
    });
  };

  const addRow = () => {
    if (saving || atMaxRows) return;
    const key = nextKey.current;
    nextKey.current += 1;
    setRows((current) => [...current, emptyRow(key)]);
    setAnnouncement(`Đã thêm chỉ số ${rows.length + 1}.`);
    pendingFocus.current = rowFieldId(key, "analyte");
  };

  const removeRow = (key: number) => {
    if (saving || rows.length < 2) return;
    const index = rows.findIndex((row) => row.key === key);
    if (index < 0) return;
    const remaining = rows.filter((row) => row.key !== key);
    // Focus sang tiêu đề dòng kế tiếp, hoặc dòng trước nếu vừa bỏ dòng cuối.
    const focusRow = remaining[Math.min(index, remaining.length - 1)];
    setRows(remaining);
    setErrors((current) => {
      const nextRows = { ...current.rows };
      delete nextRows[key];
      return { ...current, rows: nextRows };
    });
    setAnnouncement(`Đã bỏ chỉ số ${index + 1}.`);
    if (focusRow) pendingFocus.current = `lab-dong-${focusRow.key}-tieu-de`;
  };

  const fail = (nextBanner: Banner | null, nextErrors: LabFormErrors) => {
    setBanner(nextBanner);
    setErrors(nextErrors);
    setFocusTick((tick) => tick + 1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const clientErrors = validateForm(visit, rows, today);
    const request = hasErrors(clientErrors) ? null : buildCreateRequest(visit, rows, source);
    if (!request) {
      fail(null, clientErrors);
      return;
    }

    setSaving(true);
    setBanner(null);
    setErrors(NO_ERRORS);
    try {
      const created = await dataSource.createLabResults(request);
      router.push(
        labResultsHref(scenario, { kind: "created", count: created.length, measuredOn: request.measuredOn }),
      );
    } catch (error) {
      setSaving(false);
      if (!isApiClientError(error)) {
        fail({ title: "Chưa lưu được kết quả", description: NETWORK_DESCRIPTION }, NO_ERRORS);
        return;
      }
      if (error.kind === "unauthorized") {
        void refresh();
        return;
      }
      if (error.status === 400 && error.details.length > 0) {
        fail(null, mapApiFieldErrors(error.details, rows));
        return;
      }
      fail(
        {
          title: "Chưa lưu được kết quả",
          description:
            error.kind === "network"
              ? NETWORK_DESCRIPTION
              : `${error.userMessage} Các số bạn nhập vẫn còn trên màn hình, hãy thử lưu lại.`,
        },
        NO_ERRORS,
      );
    }
  };

  const handleCancel = () => {
    if (dirty) setLeaveTarget(listHref);
    else router.push(listHref);
  };

  const summary = summarizeErrors(errors, rows);
  const hasSummary = summary.length > 0 || errors.unmapped.length > 0;

  return (
    <>
      <form
        noValidate
        aria-label="Kết quả xét nghiệm của một lần khám"
        onSubmit={(event) => void handleSubmit(event)}
        className="flex min-w-0 flex-col gap-4"
      >
        {hasSummary ? (
          <LabErrorSummary
            entries={summary}
            unmapped={errors.unmapped}
            outcome="Kinetiq chưa lưu kết quả nào."
            summaryRef={summaryRef}
          />
        ) : null}
        {banner ? (
          <div ref={bannerRef} tabIndex={-1} className="outline-none">
            <ErrorState layout="banner" title={banner.title} description={banner.description} />
          </div>
        ) : null}

        <fieldset
          className={cn(
            cardVariants(),
            "m-0 gap-4 border",
            visitNeedsReview ? "border-attention bg-attention-soft" : "border-transparent",
          )}
        >
          <legend className="sr-only">Lần khám</legend>
          <p aria-hidden="true" className="text-headline">
            Lần khám
          </p>
          <TextField
            id={visitFieldId("measuredOn")}
            type="date"
            label="Ngày đo"
            required
            max={today}
            error={errors.visit.measuredOn}
            hint={
              visitNeedsReview ? "Không đọc được ngày trên phiếu, hãy chọn ngày làm xét nghiệm." : undefined
            }
            value={visit.measuredOn}
            readOnly={saving}
            onChange={(event) => updateVisit("measuredOn", event.target.value)}
          />
          <TextField
            id={visitFieldId("labName")}
            label="Nơi khám"
            autoComplete="off"
            maxLength={NAME_MAX_LENGTH}
            error={errors.visit.labName}
            hint="Ví dụ: Bệnh viện Chợ Rẫy, Phòng khám Đa khoa Hoà Hảo."
            value={visit.labName}
            readOnly={saving}
            onChange={(event) => updateVisit("labName", event.target.value)}
          />
        </fieldset>

        {rows.map((row, index) => (
          <fieldset
            key={row.key}
            className={cn(
              cardVariants({ variant: row.needsReview ? "default" : "raised" }),
              "m-0 gap-4 border",
              row.needsReview ? "border-attention bg-attention-soft" : "border-transparent",
            )}
          >
            <legend className="sr-only">
              Chỉ số {index + 1}
              {row.needsReview ? ", cần soát" : ""}
            </legend>
            <div className="flex min-w-0 items-center justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <p
                  id={`lab-dong-${row.key}-tieu-de`}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="text-headline outline-none"
                >
                  Chỉ số {index + 1}
                </p>
                {row.needsReview ? (
                  <Badge tone="attention" size="sm" icon={<ScanEye />} aria-hidden="true">
                    Cần soát
                  </Badge>
                ) : null}
              </div>
              {rows.length > 1 ? (
                <IconButton
                  label={`Bỏ chỉ số ${index + 1}${row.analyte ? `, ${rowAnalyteName(row)}` : ""}`}
                  icon={<Trash2 />}
                  disabled={saving}
                  onClick={() => removeRow(row.key)}
                  className="-mr-2"
                />
              ) : null}
            </div>
            <LabRowFields row={row} errors={errors.rows[row.key] ?? {}} readOnly={saving} onChange={updateRow} />
          </fieldset>
        ))}

        <div className="flex flex-col gap-2">
          <Button
            variant="secondary"
            icon={<Plus />}
            disabled={saving || atMaxRows}
            aria-describedby={atMaxRows ? "lab-toi-da" : undefined}
            onClick={addRow}
            className="w-full"
          >
            Thêm chỉ số
          </Button>
          {atMaxRows ? (
            <p id="lab-toi-da" className="text-footnote text-text-muted">
              Đã đủ {LAB_RESULTS_PER_REQUEST_MAX} chỉ số, mức tối đa cho một lần khám. Hãy lưu lần này rồi thêm
              tiếp.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <Button type="submit" loading={saving} loadingText="Đang lưu…" className="w-full">
            {submitLabel(rows.length)}
          </Button>
          <Button variant="ghost" disabled={saving} onClick={handleCancel} className="w-full">
            Huỷ
          </Button>
        </div>

        <div aria-live="polite" className="sr-only">
          {announcement}
        </div>
      </form>

      {leaveTarget ? (
        <ConfirmSheet
          title={leaveConfirm.title}
          description={leaveConfirm.description}
          confirmLabel={leaveConfirm.confirmLabel}
          confirmVariant="danger"
          cancelLabel={leaveConfirm.cancelLabel}
          onConfirm={() => router.push(leaveTarget)}
          onCancel={() => setLeaveTarget(null)}
        />
      ) : null}
    </>
  );
}

/** Tên chỉ số của dòng để đọc trong nhãn nút bỏ dòng. */
function rowAnalyteName(row: LabRowState): string {
  if (row.analyte === "") return "";
  if (row.analyte === "other") return row.name.trim() || OTHER_ANALYTE_LABEL;
  return LAB_ANALYTES[row.analyte].name;
}
