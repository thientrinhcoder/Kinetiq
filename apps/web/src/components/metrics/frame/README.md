# Khung màn Chỉ số dùng chung

## Cách dùng khung

Chuẩn nằm ở `docs/design/metrics-sleep.md` mục 1. Mọi màn chi tiết của tab Chỉ số (Giấc ngủ, Strain, Hồi phục,
Căng thẳng, Thể lực, Sinh hoạt) dùng đúng bộ này, không dựng lại phần đầu màn.

```tsx
// apps/web/src/app/chi-so/giac-ngu/page.tsx  (trang server)
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  MetricsDetailsSection,
  MetricsScreenError,
  MetricsScreenFrame,
  MetricsScreenLoading,
  MetricsScreenSessionExpired,
  MetricsTrendsSection,
} from "@/components/metrics/frame";
import { isApiClientError } from "@/lib/api";
import { resolveScreenParams, vnNow } from "@/lib/metrics";

const PATHNAME = "/chi-so/giac-ngu";
const HEADING_ID = "tieu-de-giac-ngu";

export default async function SleepPage({ searchParams }: PageProps<"/chi-so/giac-ngu">) {
  const today = vnNow().date; // đọc đồng hồ ở server, truyền xuống; thành phần client không tự đọc
  const params = resolveScreenParams(PATHNAME, await searchParams, today);
  if (params.kind === "redirect") redirect(params.href); // ?ngay= sai dạng hoặc tương lai; ?khoang= được giữ
  const { date, range } = params;

  return (
    <MetricsScreenFrame pathname={PATHNAME} title="Giấc ngủ" headingId={HEADING_ID} date={date} today={today} range={range}>
      {/* Khoá theo ngày để đổi ngày hiện khung xương ngay. */}
      <Suspense key={date} fallback={<MetricsScreenLoading title="Giấc ngủ" />}>
        <SleepBody date={date} today={today} range={range} />
      </Suspense>
    </MetricsScreenFrame>
  );
}
```

Trong thân màn: bắt `isApiClientError`, `kind === "unauthorized"` trả `<MetricsScreenSessionExpired />`, lỗi khác trả
`<MetricsScreenError message={error.userMessage} />`. Thẻ tóm tắt và `ListGroup` chi tiết do màn tự dựng; bọc nhóm
chi tiết bằng `MetricsDetailsSection`. Mục Xu hướng:

```tsx
<MetricsTrendsSection range={range}>
  <Suspense fallback={<TrendChartSkeleton />}>{/* TrendChart ... */}</Suspense>
</MetricsTrendsSection>
```

## Props

| Thành phần | Props | Ghi chú |
|---|---|---|
| `MetricsScreenFrame` | `pathname`, `title`, `headingId`, `date`, `today`, `range`, `children` | `section aria-labelledby`; liên kết `‹ Chỉ số` (giữ `?ngay=` `?khoang=`), hàng `h1` + bộ chọn ngày |
| `MetricsTrendsSection` | `range`, `children` | `h2 Xu hướng`, một `RangeSwitch` dính cho cả mục; các thẻ bên trong cùng `aria-busy` |
| `MetricsDetailsSection` | `title`, `children` | Một nhóm danh sách chi tiết, `h2` + nội dung |
| `MetricsScreenLoading` | `title`, `children?` | `Đang tải <title>…` ẩn; `children` là khung xương riêng của màn, mặc định hai khối chung |
| `MetricsScreenError` | `message` | `Không tải được dữ liệu`, nút `Thử lại` (`router.refresh()`) |
| `MetricsScreenSessionExpired` | không | API trả 401: kiểm phiên rồi bộ chặn tuyến đưa về đăng nhập |

## Tham số URL (`@/lib/metrics`)

- `resolveScreenParams(pathname, searchParams, today)` trả `{ kind: "ok", date, range, bucket }` hoặc
  `{ kind: "redirect", href }`. `?ngay=` sai dạng, không có trên lịch, lặp, hoặc ở tương lai: chuyển hướng về route
  không có `?ngay=`, giữ `?khoang=` hợp lệ. `?khoang=` lạ về 30, không chuyển hướng. `?ky=` không hợp khoảng thì bỏ (`bucket` trống, tự chọn).
- `screenHref(pathname, { date, today, range, bucket })` dựng liên kết giữ tham số: bỏ `?ngay=` khi là hôm nay, bỏ `?khoang=` khi là 30.
  Dùng cho liên kết từ Hôm nay vào màn và giữa các màn.

## Lưu ý

- Không có `loading.tsx` cho route: dùng `Suspense key={date}` như trên để khối đầu thật vẫn hiện khi đổi ngày.
- Trạng thái ngoại tuyến do bộ chặn tuyến xử lý chung, khung không thêm banner riêng.
