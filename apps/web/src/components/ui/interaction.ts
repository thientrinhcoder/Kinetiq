/*
 * Lớp trạng thái tương tác dùng chung cho mọi thành phần bấm được.
 *
 * Mỗi trạng thái nhấn và focus có hai bộ chọn: bộ thật (`active:`, `focus-visible:`) và bộ ép
 * `data-[demo-state=…]` để trang `/thu-thanh-phan` vẽ tĩnh trạng thái đó. Màn thật không đặt
 * `data-demo-state`. Chuỗi được viết nguyên văn để Tailwind quét thấy.
 */

/** Vòng focus bàn phím: 2px màu `focus` (≥ 8,15:1 trên mọi nền), cách mép 2px. */
export const focusRing =
  "outline-offset-2 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus data-[demo-state=focus]:outline-2 data-[demo-state=focus]:outline-solid data-[demo-state=focus]:outline-focus";

/** Vòng focus vẽ vào trong, cho phần tử sát mép thẻ hoặc danh sách. */
export const focusRingInset =
  "-outline-offset-2 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus data-[demo-state=focus]:outline-2 data-[demo-state=focus]:outline-solid data-[demo-state=focus]:outline-focus";

/** Thu nhẹ khi nhấn; `--press-scale` bằng 1 khi giảm chuyển động nên chỉ còn đổi nền. */
export const pressFeedback =
  "transition-[scale,background-color,color,border-color] duration-(--duration-instant) ease-standard motion-reduce:transition-none active:scale-(--press-scale) data-[demo-state=pressed]:scale-(--press-scale)";

/** Trạng thái ép cho trang trưng bày. */
export type DemoState = "pressed" | "focus";
