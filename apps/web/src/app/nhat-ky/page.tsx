import type { Metadata } from "next";

export const metadata: Metadata = { title: "Nhật ký" };

export default function JournalPage() {
  return (
    <section aria-labelledby="tieu-de-nhat-ky" className="flex flex-col gap-3">
      <h1 id="tieu-de-nhat-ky" className="text-title-2">
        Nhật ký
      </h1>
      <div className="rounded-lg bg-surface p-4">
        <h2 className="text-headline">Ghi lại thói quen mỗi ngày</h2>
        <p className="mt-1 text-footnote text-text-muted">
          Đánh dấu cà phê sau 14 giờ, rượu bia, ăn tối muộn hay dùng điện thoại trước khi ngủ để
          xem thói quen nào ảnh hưởng tới hồi phục.
        </p>
      </div>
    </section>
  );
}
