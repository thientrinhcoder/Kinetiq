import type { Metadata } from "next";

export const metadata: Metadata = { title: "Trợ lý" };

export default function CoachPage() {
  return (
    <section aria-labelledby="tieu-de-tro-ly" className="flex flex-col gap-3">
      <h1 id="tieu-de-tro-ly" className="text-title-2">
        Trợ lý
      </h1>
      <div className="rounded-lg bg-surface p-4">
        <h2 className="text-headline">Hỏi về sức khoẻ của bạn</h2>
        <p className="mt-1 text-footnote text-text-muted">
          Trợ lý sẽ dựa trên giấc ngủ, hồi phục và lịch tập gần đây để gợi ý nên tập nặng, tập nhẹ
          hay nghỉ ngơi hôm nay.
        </p>
      </div>
    </section>
  );
}
