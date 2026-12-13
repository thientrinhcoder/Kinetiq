"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, type ChangeEvent } from "react";
import { BackLink } from "@/components/navigation/back-link";
import { LoadingState } from "@/components/states";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type LabExtractUpload, type MockScenario } from "@/lib/data-source";
import { LabResultsForm, type LabLeaveConfirmCopy } from "./lab-results-form";
import { labResultsHref } from "./lab-results-links";
import {
  classifyPickedFile,
  initialPhotoFlowState,
  isRetryable,
  LAB_CONSENT_STORAGE_KEY,
  PHOTO_ACCEPT,
  PHOTO_SLOW_AFTER_MS,
  photoError,
  photoFlowReducer,
  readLabSheet,
  type PhotoErrorAction,
  type PhotoStep,
} from "./photo-flow-logic";
import { PhotoFileError, prepareLabImage } from "./photo-image";
import {
  PhotoChooseStep,
  PhotoConsentStep,
  PhotoErrorStep,
  PhotoReadingStep,
  PhotoReviewSummary,
} from "./photo-steps";

const REVIEW_LEAVE_COPY: LabLeaveConfirmCopy = {
  title: "Bỏ kết quả vừa đọc?",
  description: "Bạn sẽ phải đọc lại phiếu, lượt đã dùng không được hoàn.",
  confirmLabel: "Bỏ kết quả",
  cancelLabel: "Tiếp tục soát",
};

// `sessionStorage` có thể bị chặn (chế độ riêng tư, chính sách trình duyệt): khi đó hỏi đồng ý mỗi lần mở.
function readConsent(): boolean {
  try {
    return window.sessionStorage.getItem(LAB_CONSENT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeConsent(): void {
  try {
    window.sessionStorage.setItem(LAB_CONSENT_STORAGE_KEY, "1");
  } catch {
    // Không ghi được thì lần sau hỏi lại; không ảnh hưởng lượt đọc này.
  }
}

function headingOf(step: PhotoStep): string {
  if (step.name === "review") return "Soát kết quả";
  if (step.name === "manual") return "Thêm kết quả xét nghiệm";
  return "Chụp phiếu khám";
}

/**
 * Luồng chụp phiếu `/toi/xet-nghiem/them?cach=chup`: đồng ý, chọn cách lấy phiếu, chuẩn bị ảnh và đọc (Huỷ bằng
 * `AbortController`), soát trên biểu mẫu nhập tay điền sẵn, lỗi luôn có Nhập tay. Tệp và kết quả chỉ nằm trong bộ
 * nhớ của thành phần này; không lưu gì cho tới khi người dùng bấm Lưu.
 */
export function PhotoFlow({ scenario }: { scenario?: MockScenario }) {
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const listHref = labResultsHref(scenario);
  const [state, dispatch] = useReducer(photoFlowReducer, false, initialPhotoFlowState);
  const { step } = state;

  const captureInputRef = useRef<HTMLInputElement>(null);
  const pickInputRef = useRef<HTMLInputElement>(null);
  // Yêu cầu đang chạy; đổi sang yêu cầu khác hoặc huỷ thì kết quả của yêu cầu cũ bị bỏ qua.
  const controllerRef = useRef<AbortController | null>(null);
  // Tệp đã chuẩn bị, chỉ giữ để "Thử lại" sau lỗi dịch vụ hoặc mất mạng; bỏ ngay khi không còn cần.
  const heldRef = useRef<LabExtractUpload | null>(null);
  const slowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSlowTimer = () => {
    if (slowTimerRef.current !== null) clearTimeout(slowTimerRef.current);
    slowTimerRef.current = null;
  };

  const stopCurrent = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    if (slowTimerRef.current !== null) clearTimeout(slowTimerRef.current);
    slowTimerRef.current = null;
  }, []);

  // Rời trang khi đang đọc: huỷ yêu cầu, bỏ tệp.
  useEffect(
    () => () => {
      stopCurrent();
      heldRef.current = null;
    },
    [stopCurrent],
  );

  useEffect(() => {
    let cancelled = false;
    // Cờ đồng ý chỉ đọc được ở trình duyệt, nên đọc sau khi mount rồi mới chọn bước đầu.
    if (readConsent()) dispatch({ type: "consent-restored" });
    dataSource.getLabExtractStatus().then(
      (status) => {
        if (!cancelled) dispatch({ type: "status", enabled: status.enabled, remaining: status.remainingToday });
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        dispatch({ type: "status", enabled: null, remaining: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dataSource, refresh]);

  const send = async (upload: LabExtractUpload, controller: AbortController) => {
    dispatch({ type: "send", fileName: upload.fileName, size: upload.file.size });
    clearSlowTimer();
    slowTimerRef.current = setTimeout(() => dispatch({ type: "slow" }), PHOTO_SLOW_AFTER_MS);
    const event = await readLabSheet(dataSource, upload, controller.signal, () => void refresh());
    if (controllerRef.current !== controller) return;
    clearSlowTimer();
    controllerRef.current = null;
    if (!event) return;
    // Chỉ giữ tệp khi màn lỗi cho "Thử lại"; đọc xong hoặc lỗi khác thì bỏ.
    if (event.type === "result" || !isRetryable(event.error)) heldRef.current = null;
    dispatch(event);
  };

  const handleFile = async (file: File) => {
    stopCurrent();
    heldRef.current = null;
    const picked = classifyPickedFile(file);
    if (picked.kind === "error") {
      dispatch({ type: "fail", error: picked.error });
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    let upload: LabExtractUpload;
    if (picked.kind === "pdf") {
      upload = { file, fileName: file.name || "phieu-kham.pdf" };
    } else {
      dispatch({ type: "prepare", fileName: file.name });
      try {
        upload = await prepareLabImage(file, file.name);
      } catch (error) {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        controllerRef.current = null;
        dispatch({ type: "fail", error: error instanceof PhotoFileError ? error.photoError : photoError("invalid-file") });
        return;
      }
      // Bấm Huỷ trong lúc chuẩn bị ảnh: chưa gửi gì.
      if (controller.signal.aborted || controllerRef.current !== controller) return;
    }
    heldRef.current = upload;
    await send(upload, controller);
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Xoá giá trị để chọn lại đúng tệp đó vẫn kích hoạt `change`, và ô chọn không giữ tham chiếu tới tệp.
    event.target.value = "";
    if (file) void handleFile(file);
  };

  const cancelReading = () => {
    stopCurrent();
    heldRef.current = null;
    dispatch({ type: "cancel" });
  };

  const accept = () => {
    writeConsent();
    dispatch({ type: "consent" });
  };

  const goManual = () => {
    stopCurrent();
    heldRef.current = null;
    dispatch({ type: "manual" });
  };

  const onErrorAction = (action: PhotoErrorAction) => {
    switch (action) {
      case "manual":
        goManual();
        return;
      case "retake":
        dispatch({ type: "choose" });
        return;
      case "pick-again":
        // Bấm nút là thao tác của người dùng nên mở được ô chọn tệp ngay; chưa chọn thì vẫn ở màn lỗi.
        pickInputRef.current?.click();
        return;
      case "retry": {
        const upload = heldRef.current;
        if (!upload) {
          dispatch({ type: "choose" });
          return;
        }
        const controller = new AbortController();
        controllerRef.current = controller;
        void send(upload, controller);
        return;
      }
      case "back-to-list":
        return;
    }
  };

  const heading = headingOf(step);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <BackLink href={listHref}>Kết quả xét nghiệm</BackLink>
      <div className="flex flex-col gap-1">
        <h1 className="text-title-2">{heading}</h1>
        {step.name === "manual" ? (
          <p className="text-footnote text-text-muted">
            Nhập đúng số và đơn vị in trên phiếu. Mỗi lần lưu là một lần khám, tối đa 40 chỉ số.
          </p>
        ) : null}
      </div>

      {/* Hai ô chọn tệp luôn có mặt để nút "Chọn tệp khác" trên màn lỗi mở được ngay. */}
      <input
        ref={captureInputRef}
        type="file"
        accept={PHOTO_ACCEPT}
        capture="environment"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        onChange={onFileChange}
      />
      <input
        ref={pickInputRef}
        type="file"
        accept={PHOTO_ACCEPT}
        hidden
        tabIndex={-1}
        aria-hidden="true"
        onChange={onFileChange}
      />

      {step.name === "checking" ? <LoadingState title="Đang mở đọc phiếu khám…" /> : null}
      {step.name === "consent" ? <PhotoConsentStep onAccept={accept} cancelHref={listHref} /> : null}
      {step.name === "choose" ? (
        <PhotoChooseStep
          notice={step.notice}
          onCloseNotice={() => dispatch({ type: "choose" })}
          onCapture={() => captureInputRef.current?.click()}
          onPick={() => pickInputRef.current?.click()}
          onManual={goManual}
        />
      ) : null}
      {step.name === "preparing" ? (
        <PhotoReadingStep preparing slow={false} fileLabel={step.fileName} onCancel={cancelReading} />
      ) : null}
      {step.name === "reading" ? (
        <PhotoReadingStep
          preparing={false}
          slow={step.slow}
          fileLabel={`${step.fileName} · ${step.sizeLabel}`}
          onCancel={cancelReading}
        />
      ) : null}
      {step.name === "error" ? <PhotoErrorStep error={step.error} listHref={listHref} onAction={onErrorAction} /> : null}
      {step.name === "review" ? (
        <>
          <PhotoReviewSummary result={step.result} />
          <LabResultsForm
            source="photo"
            scenario={scenario}
            initialValues={step.result}
            startDirty
            leaveConfirm={REVIEW_LEAVE_COPY}
          />
        </>
      ) : null}
      {step.name === "manual" ? <LabResultsForm source="manual" scenario={scenario} /> : null}
    </div>
  );
}
