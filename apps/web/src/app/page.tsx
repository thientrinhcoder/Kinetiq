export default function TodayPage() {
  return (
    <section aria-labelledby="tieu-de-hom-nay" className="flex flex-col gap-3">
      <h1 id="tieu-de-hom-nay" className="text-title-2">
        Hôm nay
      </h1>
      <div className="rounded-lg bg-surface p-4">
        <h2 className="text-headline">Chưa có dữ liệu đồng bộ</h2>
        <p className="mt-1 text-footnote text-text-muted">
          Điểm hồi phục, mức gắng sức và giấc ngủ đêm qua sẽ hiện ở đây sau lần đồng bộ Garmin
          đầu tiên.
        </p>
      </div>
    </section>
  );
}
