"use client";

import { vietnamToday, type BodyMeasurementField, type ManualBodyMeasurement } from "@kinetiq/contracts";
import { ChevronDown, CircleAlert, CircleCheck, Plus, Scale, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { cardVariants } from "@/components/ui/card";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { IconButton } from "@/components/ui/icon-button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { formatLocalDate } from "../xet-nghiem/lab-results-logic";
import {
  BODY_DATE_TAKEN_MESSAGE,
  BODY_FORM_FIELDS,
  bodyNoticeMessage,
  buildBodyRequest,
  emptyBodyForm,
  hasSecondaryValues,
  mapBodyApiErrors,
  MEASURE_DATE_ID,
  measurementToForm,
  summarizeMeasurement,
  validateBodyForm,
  weightChanges,
  type BodyFieldSpec,
  type BodyFormErrors,
  type BodyFormState,
} from "./body-measurements-logic";

type LoadState = { status: "loading" } | { status: "ready"; measurements: ManualBodyMeasurement[] } | { status: "error" };

interface Editor {
  /** Lần khám đang sửa; không có là lần khám mới. Khi sửa thì không đổi được ngày đo. */
  previous?: ManualBodyMeasurement;
  form: BodyFormState;
  showMore: boolean;
  errors: BodyFormErrors;
  /** Lỗi chung (mạng, 503) hoặc câu của API không gắn được vào ô nào. */
  problem: string | null;
}

const BUSY_FALLBACK = "Chưa lưu được lần khám lúc này. Số đo của bạn chưa thay đổi, hãy thử lại sau ít phút.";

function upsertSorted(list: ManualBodyMeasurement[], saved: ManualBodyMeasurement): ManualBodyMeasurement[] {
  return [...list.filter((m) => m.measureDate !== saved.measureDate), saved].sort((a, b) =>
    b.measureDate.localeCompare(a.measureDate),
  );
}

/** Câu tiếng Việt cho lỗi khi lưu hoặc xoá; `null` khi lỗi 401 (phiên được làm mới). */
function describeFailure(error: unknown, action: "lưu" | "xoá", refresh: () => Promise<unknown>): string | null {
  if (!isApiClientError(error)) return `Chưa ${action} được lần khám. Hãy thử lại.`;
  if (error.kind === "unauthorized") {
    void refresh();
    return null;
  }
  if (error.kind === "network") return "Không kết nối được máy chủ Kinetiq. Hãy kiểm tra mạng rồi thử lại.";
  if (error.status === 503) return error.serverMessage ?? BUSY_FALLBACK;
  return `${error.userMessage} Số đo của bạn chưa thay đổi.`;
}

function NumberField({
  spec,
  value,
  error,
  readOnly,
  onChange,
}: {
  spec: BodyFieldSpec;
  value: string;
  error?: string;
  readOnly: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      id={spec.id}
      label={spec.label}
      error={error}
      inputMode="decimal"
      suffix={spec.unit === "" ? undefined : spec.unit}
      value={value}
      readOnly={readOnly}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function ListSkeleton() {
  return (
    <LoadingState title="Đang tải số đo cơ thể…">
      <div className="flex flex-col gap-px overflow-hidden rounded-lg">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} shape="block" className="h-16 rounded-none" />
        ))}
      </div>
    </LoadingState>
  );
}

/**
 * Nội dung `/toi/so-do-co-the`: các lần khám tự nhập (mới nhất trước) và biểu mẫu thêm, sửa, xoá. Chỉ số nào
 * Garmin không có (hoặc có nhưng cũ hơn) thì màn chỉ số và công thức lấy từ lần khám mới nhất ở đây.
 */
export function BodyMeasurementsPanel({ scenario }: { scenario?: MockScenario }) {
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<ManualBodyMeasurement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    dataSource.getBodyMeasurements().then(
      (measurements) => {
        if (!cancelled) setState({ status: "ready", measurements });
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

  const measurements = state.status === "ready" ? state.measurements : [];

  const openNew = () => {
    setNotice(null);
    setEditor({ form: emptyBodyForm(vietnamToday()), showMore: false, errors: {}, problem: null });
  };
  const openEdit = (measurement: ManualBodyMeasurement) => {
    setNotice(null);
    const form = measurementToForm(measurement);
    setEditor({ previous: measurement, form, showMore: hasSecondaryValues(form), errors: {}, problem: null });
  };
  const updateValue = (field: BodyMeasurementField, value: string) =>
    setEditor((current) =>
      current ? { ...current, form: { ...current.form, values: { ...current.form.values, [field]: value } } } : current,
    );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editor || saving) return;
    const errors = validateBodyForm(editor.form, vietnamToday());
    if (!editor.previous && measurements.some((m) => m.measureDate === editor.form.measureDate)) {
      errors.measureDate = BODY_DATE_TAKEN_MESSAGE;
    }
    if (Object.keys(errors).length > 0) {
      const needsMore = BODY_FORM_FIELDS.some((spec) => !spec.primary && errors[spec.key]);
      setEditor({ ...editor, errors, problem: null, showMore: editor.showMore || needsMore });
      return;
    }
    const request = buildBodyRequest(editor.form);
    const date = editor.form.measureDate;
    const previous = editor.previous ?? measurements.find((m) => m.measureDate === date);
    setSaving(true);
    try {
      const saved = await dataSource.saveBodyMeasurement(date, request);
      setState({ status: "ready", measurements: upsertSorted(measurements, saved) });
      setEditor(null);
      setNotice(bodyNoticeMessage("saved", formatLocalDate(date), weightChanges(previous, request)));
    } catch (error) {
      if (isApiClientError(error) && error.status === 400 && error.details.length > 0) {
        const mapped = mapBodyApiErrors(error.details);
        setEditor({ ...editor, errors: mapped.fields, problem: mapped.unmapped.join(" ") || null });
      } else {
        const problem = describeFailure(error, "lưu", refresh);
        if (problem) setEditor({ ...editor, errors: {}, problem });
      }
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirming) return;
    setDeleting(true);
    setDeleteProblem(null);
    try {
      await dataSource.deleteBodyMeasurement(confirming.measureDate);
      setState({ status: "ready", measurements: measurements.filter((m) => m.measureDate !== confirming.measureDate) });
      setNotice(bodyNoticeMessage("deleted", formatLocalDate(confirming.measureDate), confirming.weightKg !== null));
      setEditor(null);
      setConfirming(null);
    } catch (error) {
      const problem = describeFailure(error, "xoá", refresh);
      if (problem) setDeleteProblem(problem);
    } finally {
      setDeleting(false);
    }
  };

  if (state.status === "loading") return <ListSkeleton />;
  if (state.status === "error") {
    return (
      <ErrorState
        layout="section"
        title="Không tải được số đo cơ thể"
        onRetry={() => {
          setState({ status: "loading" });
          setAttempt((value) => value + 1);
        }}
      />
    );
  }

  const errors = editor?.errors ?? {};
  return (
    <>
      {notice ? (
        <div role="status" className="flex items-start gap-2 rounded-md bg-surface-raised py-1 pr-1 pl-3">
          <CircleCheck aria-hidden="true" className="my-3 size-5 shrink-0 text-success" />
          <p className="my-3 min-w-0 flex-1 text-footnote text-text">{notice}</p>
          <IconButton label="Đóng thông báo" icon={<X />} onClick={() => setNotice(null)} />
        </div>
      ) : null}

      {editor ? (
        <form
          noValidate
          onSubmit={submit}
          aria-labelledby="tieu-de-lan-kham"
          className={cardVariants({ className: "gap-4" })}
        >
          <h2 id="tieu-de-lan-kham" className="text-headline">
            {editor.previous ? `Sửa lần khám ${formatLocalDate(editor.previous.measureDate)}` : "Thêm lần khám"}
          </h2>
          {editor.previous ? null : (
            <TextField
              id={MEASURE_DATE_ID}
              type="date"
              label="Ngày đo"
              required
              max={vietnamToday()}
              hint="Chọn ngày đã có lần khám thì mở lần khám đó để sửa."
              error={errors.measureDate}
              value={editor.form.measureDate}
              readOnly={saving}
              onChange={(event) => {
                const date = event.target.value;
                // Ngày đã có lần khám: mở lần khám đó (thay cả dòng sẽ xoá các chỉ số không gõ lại).
                const existing = measurements.find((m) => m.measureDate === date);
                if (existing) openEdit(existing);
                else setEditor({ ...editor, form: { ...editor.form, measureDate: date } });
              }}
            />
          )}
          {BODY_FORM_FIELDS.filter((spec) => spec.primary).map((spec) => (
            <NumberField
              key={spec.key}
              spec={spec}
              value={editor.form.values[spec.key]}
              error={errors[spec.key]}
              readOnly={saving}
              onChange={(value) => updateValue(spec.key, value)}
            />
          ))}
          {editor.showMore ? (
            BODY_FORM_FIELDS.filter((spec) => !spec.primary).map((spec) => (
              <NumberField
                key={spec.key}
                spec={spec}
                value={editor.form.values[spec.key]}
                error={errors[spec.key]}
                readOnly={saving}
                onChange={(value) => updateValue(spec.key, value)}
              />
            ))
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="self-start"
              icon={<ChevronDown />}
              aria-expanded={false}
              onClick={() => setEditor({ ...editor, showMore: true })}
            >
              Thêm chỉ số
            </Button>
          )}
          <p className="text-footnote text-text-muted">
            BMI tự tính từ cân nặng và chiều cao trong hồ sơ. Bỏ trống chỉ số không đo.
          </p>
          {editor.problem ? (
            <p role="alert" className="flex items-start gap-2 text-footnote text-danger">
              <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
              {editor.problem}
            </p>
          ) : null}
          <div className="flex flex-col gap-2">
            <Button type="submit" loading={saving} className="w-full">
              Lưu lần khám
            </Button>
            <Button type="button" variant="ghost" disabled={saving} className="w-full" onClick={() => setEditor(null)}>
              Huỷ
            </Button>
            {editor.previous ? (
              <Button
                type="button"
                variant="ghost"
                disabled={saving}
                className="w-full text-danger"
                icon={<Trash2 />}
                onClick={() => {
                  setDeleteProblem(null);
                  setConfirming(editor.previous ?? null);
                }}
              >
                Xoá lần khám
              </Button>
            ) : null}
          </div>
        </form>
      ) : (
        <Button className="w-full" icon={<Plus />} onClick={openNew}>
          Thêm lần khám
        </Button>
      )}

      {measurements.length === 0 ? (
        <EmptyState
          layout="section"
          icon={<Scale strokeWidth={1.75} />}
          title="Chưa có lần khám nào"
          description="Mỗi lần đi khám hoặc cân ở phòng khám, nhập cân nặng, tỷ lệ mỡ, khối lượng cơ. Chỉ số nào Garmin không có thì Kinetiq lấy từ đây."
        />
      ) : (
        <section aria-labelledby="tieu-de-cac-lan-kham" className="flex min-w-0 flex-col gap-2">
          <h2 id="tieu-de-cac-lan-kham" className="text-headline">
            Các lần khám
          </h2>
          <ListGroup>
            {measurements.map((measurement) => (
              <li key={measurement.measureDate}>
                <ListRow
                  title={formatLocalDate(measurement.measureDate)}
                  description={summarizeMeasurement(measurement)}
                  onClick={() => openEdit(measurement)}
                />
              </li>
            ))}
          </ListGroup>
        </section>
      )}

      {confirming ? (
        <ConfirmSheet
          title={`Xoá lần khám ngày ${formatLocalDate(confirming.measureDate)}?`}
          description={
            deleteProblem ??
            (confirming.weightKg !== null
              ? "Số đo của lần khám này bị xoá. Kinetiq sẽ tính lại điểm 28 ngày gần nhất theo cân nặng còn lại."
              : "Số đo của lần khám này bị xoá.")
          }
          confirmLabel="Xoá lần khám"
          confirmVariant="danger"
          cancelLabel="Giữ lại"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
    </>
  );
}
