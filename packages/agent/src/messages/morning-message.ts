// Chữ tin Telegram (chưa gửi) dựng từ cùng bản lời khuyên đã lưu, cùng số và cùng định dạng với thẻ Hôm nay
// (docs/design/advice-card.md mục 12). Chữ thường: không Markdown, không emoji, không liên kết. Bất biến: mọi số trong
// tin đều thấy được ở đâu đó trên thẻ của cùng bản lời khuyên (chip `figures`, dòng `lines`, kê bài `prescription`,
// ghi chú an toàn, cảnh báo, ngày); không lấy số từ `facts` mà thẻ không hiện. Strain mục tiêu là số đã qua trần an
// toàn, nên tin và chip luôn cùng một số.
import type { DayAdvice, ProactiveAlertCode, RecommendationAlert, TrainingPrescription } from "@kinetiq/contracts";
import { fmt1, fmtInt, fmtSeries } from "@kinetiq/scoring";

const vnDate = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
const range = (min: number, max: number): string => (min === max ? `${min}` : `${min}–${max}`);
const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);
const lowerFirst = (text: string): string => text.charAt(0).toLocaleLowerCase("vi") + text.slice(1);

/** Kê bài một câu: `Chạy bộ 45–60 phút, vùng 4 (151–168 nhịp/phút), Strain mục tiêu 13,7–16,7`. */
export function describePrescription(p: TrainingPrescription): string {
  const i = p.intensity;
  const effort =
    i.mode === "hr"
      ? `vùng ${i.zone} (${range(i.bpm.min, i.bpm.max)} nhịp/phút)`
      : `gắng sức ${range(i.rpe.min, i.rpe.max)}/10${i.talkTest ? " (vẫn nói chuyện được thành câu)" : ""}`;
  const parts = [`${p.label} ${range(p.durationMin.min, p.durationMin.max)} phút`, effort];
  const t = p.targetStrain;
  // Hai cận trùng nhau (trần an toàn ép cận dưới) thì chỉ nêu một số, không viết `10,0–10,0`.
  if (t !== null) parts.push(t.min === null || t.min >= t.max ? `Strain tối đa ${fmt1(t.max)}` : `Strain mục tiêu ${fmt1(t.min)}–${fmt1(t.max)}`);
  return parts.join(", ");
}

/**
 * Tin lời khuyên buổi sáng từ bản `morning` đã lưu (ném lỗi với khung khác). Dòng đầu có ngày và Hồi phục, rồi
 * headline, dòng an toàn, mỗi phần một đoạn, cuối cùng là nguồn.
 */
export function renderMorningMessage(advice: DayAdvice): string {
  if (advice.window !== "morning") throw new Error("Tin buổi sáng chỉ dựng từ khung morning");
  const recovery = advice.sections[0]?.reason.figures.find((f) => f.label.startsWith("Hồi phục"));
  const head = recovery ? `Sáng ${vnDate(advice.date)} · ${recovery.label} ${recovery.display}` : `Sáng ${vnDate(advice.date)}`;
  const lines = [head, advice.headline];
  if (advice.safety.length > 0) lines.push(sentence(`Đã điều chỉnh theo hồ sơ: ${advice.safety.map((s) => lowerFirst(s.note)).join("; ")}`));
  if (advice.insight?.warnings?.length) lines.push(...advice.insight.warnings.map(sentence));
  // Buổi tập AI soạn thay kê bài của luật, như trên thẻ.
  const workout = advice.insight?.workout;
  lines.push("");
  for (const s of advice.sections) {
    const body = s.lines.map(sentence);
    // Dòng đầu phần Hoạt động là câu kê bài; tin thay bằng câu đủ (kèm Strain mục tiêu) để khỏi lặp.
    if (s.kind === "training" && workout) body.splice(0, body.length, workout.prescription ? sentence(describePrescription(workout.prescription)) : "Nghỉ hẳn.", ...workout.steps.map(sentence));
    else if (s.kind === "training" && advice.prescription !== null) body[0] = sentence(describePrescription(advice.prescription));
    lines.push(`${s.title}: ${body.join(" ")}`);
  }
  lines.push("", advice.source === "llm" ? "Viết bởi trợ lý. Không thay lời khuyên của bác sĩ." : "Viết theo luật. Không thay lời khuyên của bác sĩ.");
  return lines.join("\n");
}

/** Câu của một cảnh báo chủ động (docs/design/advice-card.md mục 12.2); không nêu bệnh. */
export function proactiveAlertSentence(alert: RecommendationAlert & { code: ProactiveAlertCode }): string {
  switch (alert.code) {
    case "spo2_low":
      return (
        `Nên kiểm tra với bác sĩ: SpO2 khi ngủ ${alert.series.map((v) => `${fmtInt(v)}%`).join(" → ")} hai đêm liền, dưới mức 90%.\n` +
        "Đồng hồ đo ở cổ tay có sai số; hôm nay chỉ vận động nhẹ."
      );
    case "rhr_very_high": {
      const base = alert.baseline === null ? "" : `, cao hơn nền ${fmtInt(alert.baseline)} bpm từ 10 trở lên`;
      return `Nên kiểm tra với bác sĩ: nhịp tim nghỉ ${fmtSeries(alert.series, 0)} bpm ba ngày liền${base}.`;
    }
    case "illness":
      return "Cảnh báo: có dấu hiệu sắp ốm. Nhiều chỉ số cùng lệch khỏi mức nền sáng nay. Hôm nay nên nghỉ.";
  }
}

/** `ProactiveAlert.messageText`: dòng `Kinetiq · 12/12/2026` rồi câu cảnh báo. */
export function renderProactiveAlertMessage(date: string, alert: RecommendationAlert & { code: ProactiveAlertCode }): string {
  return `Kinetiq · ${vnDate(date)}\n${proactiveAlertSentence(alert)}`;
}
