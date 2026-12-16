"use client";

import type { Profile, Sex, SmokingStatus } from "@kinetiq/contracts";
import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card } from "@/components/ui/card";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton } from "@/components/ui/skeleton";
import { TextField } from "@/components/ui/text-field";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import {
  HEALTH_PROFILE_FIELDS,
  INTENSITY_GOAL_DEFAULT_HINT,
  SEX_LABELS,
  SMOKING_LABELS,
  TRAINING_GOAL_OPTIONS,
} from "../health-profile-copy";
import {
  buildProfilePatch,
  mapApiFieldErrors,
  patchRecalculatesScores,
  PROFILE_FIELD_IDS,
  PROFILE_FIELD_KEYS,
  PROFILE_FIELD_LABELS,
  profileToFormState,
  sleepNeedOptions,
  validateProfileForm,
  type ProfileFieldErrors,
  type ProfileFieldKey,
  type ProfileFormState,
} from "../health-profile-form";
import { currentVnYear, profileHomeHref, savedProfileHref } from "../health-profile-links";

const SEX_OPTIONS = (["male", "female", "unspecified"] as const satisfies readonly Sex[]).map((value) => ({
  value,
  label: SEX_LABELS[value],
}));

/** Mỗi mục tiêu thể lực một dòng nhãn và một dòng giải thích phân bố vùng tim. */
const TRAINING_GOAL_CHOICES = TRAINING_GOAL_OPTIONS.map(({ value, label, description }) => ({
  value,
  label: (
    <span className="flex flex-col gap-0.5 py-1.5">
      <span>{label}</span>
      <span className="text-footnote text-text-muted">{description}</span>
    </span>
  ),
}));

const SMOKING_ORDER = ["never", "former", "current", "unspecified"] as const satisfies readonly SmokingStatus[];

/** Câu của API khi 503; dùng lại nguyên câu đó nếu thân lỗi không mang `message`. */
const BUSY_FALLBACK =
  "Chưa lưu được hồ sơ vì hệ thống tạm chưa tính lại được điểm. Hồ sơ của bạn chưa thay đổi, hãy thử lại sau ít phút.";

type Banner = { title: string; description: string };

type LoadState = { status: "loading" } | { status: "ready"; profile: Profile } | { status: "error" };

function FormSkeleton() {
  return (
    <LoadingState title="Đang tải hồ sơ sức khoẻ…">
      <Card className="gap-5 p-4">
        {Array.from({ length: 9 }, (_, index) => (
          <Skeleton key={index} shape="block" className="h-19" />
        ))}
      </Card>
    </LoadingState>
  );
}

/** Nhảy tới ô của một lỗi trong khối tóm tắt: đưa focus vào ô nhập đầu tiên của phần tử có `id`. */
function focusField(id: string): void {
  const target = document.getElementById(id);
  if (!target) return;
  const control = target.matches("input, select, textarea")
    ? target
    : (target.querySelector<HTMLElement>("input:checked, input, select") ?? target);
  control.scrollIntoView({ block: "center" });
  control.focus();
}

function ErrorSummary({
  errors,
  unmapped,
  summaryRef,
}: {
  errors: ProfileFieldErrors;
  unmapped: readonly string[];
  summaryRef: React.RefObject<HTMLDivElement | null>;
}) {
  const keys = PROFILE_FIELD_KEYS.filter((key) => errors[key] !== undefined);
  const count = keys.length + unmapped.length;
  return (
    <div
      ref={summaryRef}
      role="alert"
      tabIndex={-1}
      className="flex flex-col gap-2 rounded-md border border-danger bg-recovery-low-soft p-3 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <p className="flex items-start gap-2 text-footnote font-semibold text-text">
        <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0 text-danger" />
        Có {count} ô cần sửa. Hồ sơ của bạn chưa thay đổi.
      </p>
      <ul className="flex flex-col text-footnote text-text">
        {keys.map((key) => (
          <li key={key}>
            <a
              href={`#${PROFILE_FIELD_IDS[key]}`}
              onClick={(event: MouseEvent) => {
                event.preventDefault();
                focusField(PROFILE_FIELD_IDS[key]);
              }}
              className="inline-flex min-h-touch items-center underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {PROFILE_FIELD_LABELS[key]}
            </a>
          </li>
        ))}
        {unmapped.map((message) => (
          <li key={message} className="py-1">
            {message}
          </li>
        ))}
      </ul>
    </div>
  );
}

function EditForm({ profile, scenario }: { profile: Profile; scenario?: MockScenario }) {
  const router = useRouter();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const year = currentVnYear();

  const [state, setState] = useState<ProfileFormState>(() => profileToFormState(profile));
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [unmapped, setUnmapped] = useState<string[]>([]);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [saving, setSaving] = useState(false);
  // Mỗi lần gửi lỗi tăng một nấc để đưa focus vào khối tóm tắt hoặc dải lỗi, kể cả khi nội dung lỗi không đổi.
  const [focusTick, setFocusTick] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusTick === 0) return;
    (summaryRef.current ?? bannerRef.current)?.focus();
  }, [focusTick]);

  const options = useMemo(
    () => sleepNeedOptions(profile.sleepNeedBaseMin, state.birthYear, year),
    [profile.sleepNeedBaseMin, state.birthYear, year],
  );

  const update = <K extends keyof ProfileFormState>(key: K, value: ProfileFormState[K]) => {
    if (saving) return;
    setState((current) => ({ ...current, [key]: value }));
    // Sửa ô nào thì lỗi của ô đó hết hiệu lực; lỗi các ô khác giữ tới lần gửi sau.
    setErrors((current) => {
      if (current[key as ProfileFieldKey] === undefined) return current;
      const next = { ...current };
      delete next[key as ProfileFieldKey];
      return next;
    });
  };

  const fail = (nextBanner: Banner | null, nextErrors: ProfileFieldErrors, nextUnmapped: string[]) => {
    setBanner(nextBanner);
    setErrors(nextErrors);
    setUnmapped(nextUnmapped);
    setFocusTick((tick) => tick + 1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const clientErrors = validateProfileForm(state, year);
    if (Object.keys(clientErrors).length > 0) {
      fail(null, clientErrors, []);
      return;
    }

    const patch = buildProfilePatch(profile, state, year);
    if (Object.keys(patch).length === 0) {
      // Không đổi gì: không gọi API, không có dải "Đã lưu".
      router.push(profileHomeHref(scenario));
      return;
    }

    setSaving(true);
    setBanner(null);
    setErrors({});
    setUnmapped([]);
    try {
      await dataSource.updateProfile(patch);
      router.push(savedProfileHref(patchRecalculatesScores(patch), scenario));
    } catch (error) {
      setSaving(false);
      if (!isApiClientError(error)) {
        fail({ title: "Chưa lưu được hồ sơ", description: "Đã có lỗi xảy ra. Hồ sơ của bạn chưa thay đổi, hãy thử lại." }, {}, []);
        return;
      }
      if (error.kind === "unauthorized") {
        void refresh();
        return;
      }
      if (error.kind === "network") {
        fail(
          {
            title: "Chưa gửi được hồ sơ",
            description: "Không kết nối được máy chủ Kinetiq. Hãy kiểm tra mạng rồi bấm Lưu hồ sơ lại.",
          },
          {},
          [],
        );
        return;
      }
      if (error.status === 400 && error.details.length > 0) {
        const mapped = mapApiFieldErrors(error.details);
        fail(null, mapped.fields, mapped.unmapped);
        return;
      }
      if (error.status === 503) {
        fail({ title: "Hệ thống đang bận", description: error.serverMessage ?? BUSY_FALLBACK }, {}, []);
        return;
      }
      fail({ title: "Chưa lưu được hồ sơ", description: `${error.userMessage} Hồ sơ của bạn chưa thay đổi.` }, {}, []);
    }
  };

  const hasSummary = Object.keys(errors).length > 0 || unmapped.length > 0;
  const smokingOptions = SMOKING_ORDER.map((value) => ({
    value,
    label: SMOKING_LABELS[value],
    details:
      value === "former" ? (
        <TextField
          id={PROFILE_FIELD_IDS.smokingQuitYear}
          label="Năm bỏ thuốc"
          hint="Không bắt buộc. Kinetiq lưu năm bỏ thuốc nên không phải sửa lại mỗi năm."
          error={errors.smokingQuitYear}
          inputMode="numeric"
          maxLength={4}
          pattern="[0-9]*"
          value={state.smokingQuitYear}
          readOnly={saving}
          onChange={(event) => update("smokingQuitYear", event.target.value)}
        />
      ) : undefined,
  }));

  return (
    <form noValidate aria-labelledby="tieu-de-sua-ho-so" onSubmit={(event) => void handleSubmit(event)}>
      <Card className="gap-5 p-4">
        {hasSummary ? <ErrorSummary errors={errors} unmapped={unmapped} summaryRef={summaryRef} /> : null}
        {banner ? (
          <div ref={bannerRef} tabIndex={-1} className="outline-none">
            <ErrorState layout="banner" title={banner.title} description={banner.description} />
          </div>
        ) : null}

        <TextField
          id={PROFILE_FIELD_IDS.birthYear}
          label={HEALTH_PROFILE_FIELDS.birthYear.label}
          hint={HEALTH_PROFILE_FIELDS.birthYear.explanation}
          error={errors.birthYear}
          inputMode="numeric"
          autoComplete="bday-year"
          maxLength={4}
          pattern="[0-9]*"
          value={state.birthYear}
          readOnly={saving}
          onChange={(event) => update("birthYear", event.target.value)}
        />

        <div id={PROFILE_FIELD_IDS.sex}>
          <ChoiceGroup
            legend={HEALTH_PROFILE_FIELDS.sex.label}
            name="gioi-tinh"
            hint={`${HEALTH_PROFILE_FIELDS.sex.explanation} Chưa trả lời thì Kinetiq dùng hệ số trung bình.`}
            error={errors.sex}
            options={SEX_OPTIONS}
            value={state.sex}
            readOnly={saving}
            onChange={(value) => update("sex", value)}
          />
        </div>

        <TextField
          id={PROFILE_FIELD_IDS.heightCm}
          label={HEALTH_PROFILE_FIELDS.heightCm.label}
          hint={HEALTH_PROFILE_FIELDS.heightCm.explanation}
          error={errors.heightCm}
          inputMode="decimal"
          suffix="cm"
          value={state.heightCm}
          readOnly={saving}
          onChange={(event) => update("heightCm", event.target.value)}
        />

        <SelectField
          id={PROFILE_FIELD_IDS.sleepNeedBaseMin}
          label={HEALTH_PROFILE_FIELDS.sleepNeedBaseMin.label}
          hint={HEALTH_PROFILE_FIELDS.sleepNeedBaseMin.explanation}
          error={errors.sleepNeedBaseMin}
          value={state.sleepNeedBaseMin}
          onChange={(event) => update("sleepNeedBaseMin", event.target.value)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>

        <div id={PROFILE_FIELD_IDS.smokingStatus}>
          <ChoiceGroup
            legend={HEALTH_PROFILE_FIELDS.smokingStatus.label}
            name="hut-thuoc"
            hint={HEALTH_PROFILE_FIELDS.smokingStatus.explanation}
            error={errors.smokingStatus}
            options={smokingOptions}
            value={state.smokingStatus}
            readOnly={saving}
            onChange={(value) => update("smokingStatus", value)}
          />
        </div>

        <TextField
          id={PROFILE_FIELD_IDS.weeklyIntensityGoalMin}
          label={HEALTH_PROFILE_FIELDS.weeklyIntensityGoalMin.label}
          hint={`${INTENSITY_GOAL_DEFAULT_HINT}. ${HEALTH_PROFILE_FIELDS.weeklyIntensityGoalMin.explanation}`}
          error={errors.weeklyIntensityGoalMin}
          inputMode="numeric"
          maxLength={5}
          suffix="phút"
          value={state.weeklyIntensityGoalMin}
          readOnly={saving}
          onChange={(event) => update("weeklyIntensityGoalMin", event.target.value)}
        />

        <div id={PROFILE_FIELD_IDS.trainingGoal}>
          <ChoiceGroup
            legend={HEALTH_PROFILE_FIELDS.trainingGoal.label}
            name="muc-tieu-the-luc"
            hint={HEALTH_PROFILE_FIELDS.trainingGoal.explanation}
            error={errors.trainingGoal}
            options={TRAINING_GOAL_CHOICES}
            value={state.trainingGoal}
            readOnly={saving}
            onChange={(value) => update("trainingGoal", value)}
          />
        </div>

        <TextField
          id={PROFILE_FIELD_IDS.morningTime}
          label={HEALTH_PROFILE_FIELDS.morningTime.label}
          hint={`${HEALTH_PROFILE_FIELDS.morningTime.explanation} Theo giờ Việt Nam.`}
          error={errors.morningTime}
          type="time"
          step={60}
          value={state.morningTime}
          readOnly={saving}
          onChange={(event) => update("morningTime", event.target.value)}
        />

        <div className="flex flex-col gap-2">
          <Button type="submit" loading={saving} loadingText="Đang lưu…" className="w-full">
            Lưu hồ sơ
          </Button>
          <Link href={profileHomeHref(scenario)} className={buttonVariants({ variant: "ghost", className: "w-full" })}>
            Huỷ
          </Link>
        </div>
      </Card>
    </form>
  );
}

/** Biểu mẫu `/toi/ho-so`: tải hồ sơ hiện tại rồi cho sửa; chỉ gửi trường đã đổi qua `PUT /api/me/profile`. */
export function HealthProfileForm({ scenario }: { scenario?: MockScenario }) {
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    dataSource.getProfile().then(
      (profile) => {
        if (!cancelled) setLoad({ status: "ready", profile });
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
  }, [dataSource, attempt, refresh]);

  if (load.status === "loading") return <FormSkeleton />;
  if (load.status === "error") {
    return (
      <ErrorState
        layout="section"
        title="Không tải được hồ sơ sức khoẻ"
        onRetry={() => {
          setLoad({ status: "loading" });
          setAttempt((value) => value + 1);
        }}
      />
    );
  }
  return <EditForm profile={load.profile} scenario={scenario} />;
}
