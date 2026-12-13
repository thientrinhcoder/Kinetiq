"use client";

import type { LabResult } from "@kinetiq/contracts";
import { CircleCheck, Flag, FlaskConical, PenLine, Stethoscope, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { cardVariants } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { SectionHeader } from "@/components/ui/section-header";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiClientError } from "@/lib/api";
import { useSession } from "@/lib/auth/session-context";
import { getDataSource, type MockScenario } from "@/lib/data-source";
import { formatNumber } from "@/lib/format";
import {
  labNoticeMessage,
  labResultEditHref,
  labResultNewHref,
  labResultsHref,
  type LabNotice,
} from "./lab-results-links";
import {
  analyteDisplayName,
  countLatestOutOfRange,
  describeReference,
  describeVisit,
  formatLabQuantity,
  formatLocalDate,
  groupVisits,
  type LabVisit,
} from "./lab-results-logic";

type LoadState = { status: "loading" } | { status: "ready"; results: LabResult[] } | { status: "error" };

function VisitsSkeleton() {
  return (
    <LoadingState title="Đang tải kết quả xét nghiệm…">
      <div className="flex flex-col gap-3">
        <Skeleton shape="title" />
        <div className="flex flex-col gap-px overflow-hidden rounded-lg">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} shape="block" className="h-16 rounded-none" />
          ))}
        </div>
      </div>
    </LoadingState>
  );
}

function NoticeStrip({ notice, onClose }: { notice: LabNotice; onClose: () => void }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-md bg-surface-raised py-1 pr-1 pl-3">
      <CircleCheck aria-hidden="true" className="my-3 size-5 shrink-0 text-success" />
      <p className="my-3 min-w-0 flex-1 text-footnote text-text">{labNoticeMessage(notice)}</p>
      <IconButton label="Đóng thông báo" icon={<X />} onClick={onClose} />
    </div>
  );
}

function ContactCareCard({ count }: { count: number }) {
  return (
    <section
      aria-labelledby="lien-he-co-so-y-te"
      data-slot="contact-care"
      className={cardVariants({ className: "gap-2" })}
    >
      <div className="flex items-center gap-2">
        <Stethoscope aria-hidden="true" className="size-5 shrink-0 text-attention" />
        <h2 id="lien-he-co-so-y-te" className="text-headline">
          Nên liên hệ cơ sở y tế
        </h2>
      </div>
      <p className="text-body text-text">
        Có {formatNumber(count)} kết quả nằm ngoài khoảng tham chiếu in trên phiếu. Điều này chưa có nghĩa là bạn
        có bệnh. Hãy hỏi bác sĩ hoặc nơi đã làm xét nghiệm để được giải thích.
      </p>
    </section>
  );
}

function ReferenceText({ result }: { result: LabResult }) {
  const { visible, spoken } = describeReference(result);
  if (visible === spoken) return <span>{visible}</span>;
  return (
    <span>
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}

function ResultRow({ result, scenario }: { result: LabResult; scenario?: MockScenario }) {
  return (
    <li>
      <ListRow
        href={labResultEditHref(result.id, scenario)}
        title={analyteDisplayName(result)}
        description={
          <span className="flex flex-col items-start gap-1">
            <ReferenceText result={result} />
            {result.outOfRange ? (
              <Badge tone="attention" size="sm" icon={<Flag />}>
                Ngoài khoảng tham chiếu
              </Badge>
            ) : null}
          </span>
        }
        value={formatLabQuantity(result.value, result.unit)}
      />
    </li>
  );
}

function VisitSection({ visit, scenario }: { visit: LabVisit; scenario?: MockScenario }) {
  const titleId = `lan-kham-${visit.key.replace(/[^a-zA-Z0-9-]/g, "-")}`;
  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
      <SectionHeader
        titleId={titleId}
        title={formatLocalDate(visit.measuredOn)}
        description={describeVisit(visit)}
      />
      <ListGroup>
        {visit.results.map((result) => (
          <ResultRow key={result.id} result={result} scenario={scenario} />
        ))}
      </ListGroup>
    </section>
  );
}

/**
 * Nội dung `/toi/xet-nghiem`: nút nhập tay, dải vừa lưu/sửa/xoá, thẻ "Nên liên hệ cơ sở y tế" và các lần
 * khám. Đọc `GET /api/me/lab-results` qua `DataSource`.
 */
export function LabResultsList({ scenario, notice: initialNotice }: { scenario?: MockScenario; notice: LabNotice | null }) {
  const router = useRouter();
  const { refresh } = useSession();
  const dataSource = useMemo(() => getDataSource({ scenario }), [scenario]);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<LabNotice | null>(initialNotice);

  useEffect(() => {
    let cancelled = false;
    dataSource.getLabResults().then(
      (results) => {
        if (!cancelled) setState({ status: "ready", results });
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

  // Gỡ tham số dải thông báo để tải lại trang không hiện lại; dải vẫn ở lại vì đã nằm trong state.
  useEffect(() => {
    if (initialNotice) router.replace(labResultsHref(scenario), { scroll: false });
  }, [initialNotice, router, scenario]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  };

  const visits = useMemo(() => (state.status === "ready" ? groupVisits(state.results) : []), [state]);
  const careCount = state.status === "ready" ? countLatestOutOfRange(state.results) : 0;

  return (
    <>
      {state.status === "error" ? null : (
        <div data-slot="actions">
          <Link href={labResultNewHref(scenario)} className={buttonVariants({ className: "w-full" })}>
            <PenLine aria-hidden="true" />
            Nhập tay
          </Link>
        </div>
      )}

      {notice ? (
        <div data-slot="notice">
          <NoticeStrip notice={notice} onClose={() => setNotice(null)} />
        </div>
      ) : null}

      {state.status === "loading" ? <VisitsSkeleton /> : null}
      {state.status === "error" ? (
        <ErrorState layout="section" title="Không tải được kết quả xét nghiệm" onRetry={retry} />
      ) : null}
      {state.status === "ready" && state.results.length === 0 ? (
        <EmptyState
          layout="section"
          icon={<FlaskConical strokeWidth={1.75} />}
          title="Chưa có kết quả xét nghiệm nào"
          description="Nhập tay từng chỉ số trên phiếu khám của bạn."
        />
      ) : null}
      {state.status === "ready" && state.results.length > 0 ? (
        <>
          {careCount > 0 ? <ContactCareCard count={careCount} /> : null}
          <div data-slot="visits" className="flex min-w-0 flex-col gap-5">
            {visits.map((visit) => (
              <VisitSection key={visit.key} visit={visit} scenario={scenario} />
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}
