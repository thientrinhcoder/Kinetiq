import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import { checkPassword, PASSWORD_MIN_LENGTH } from "./password-rules";

const RULES = [
  { key: "length", label: `Ít nhất ${PASSWORD_MIN_LENGTH} ký tự` },
  { key: "letter", label: "Có chữ cái" },
  { key: "digit", label: "Có chữ số" },
] as const;

/**
 * Chỉ báo độ mạnh theo quy tắc 4: thanh ba nấc (trang trí) và danh sách ba điều kiện, mỗi điều
 * kiện có biểu tượng và chữ "đạt"/"chưa đạt" cho trình đọc màn hình. Ô nhập trỏ tới `id` này qua
 * `aria-describedby`; không đặt vùng live để khỏi đọc lại mỗi lần gõ phím.
 */
export function PasswordStrength({ id, password, className }: { id: string; password: string; className?: string }) {
  const check = checkPassword(password);
  const met = RULES.filter((rule) => check[rule.key]).length;
  const summary = check.ok ? "Mật khẩu đã đạt yêu cầu" : `Đạt ${met}/${RULES.length} yêu cầu`;

  return (
    <div id={id} className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex min-w-0 items-center gap-3">
        <div aria-hidden="true" className="flex flex-1 gap-1">
          {RULES.map((rule, index) => (
            <span
              key={rule.key}
              className={cn(
                "h-1 flex-1 rounded-full transition-[background-color] duration-(--duration-fast) ease-standard motion-reduce:transition-none",
                index < met ? (check.ok ? "bg-success" : "bg-text-muted") : "bg-ring-track",
              )}
            />
          ))}
        </div>
        <p className={cn("shrink-0 text-caption", check.ok ? "text-success" : "text-text-muted")}>{summary}</p>
      </div>
      <ul className="flex min-w-0 flex-col gap-1">
        {RULES.map((rule) => {
          const ok = check[rule.key];
          return (
            <li key={rule.key} className={cn("flex items-center gap-2 text-footnote", ok ? "text-text" : "text-text-muted")}>
              {ok ? (
                <Check aria-hidden="true" className="size-4 shrink-0 text-success" strokeWidth={2.5} />
              ) : (
                <Circle aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
              )}
              <span>
                {rule.label}
                <span className="sr-only">{ok ? ": đạt" : ": chưa đạt"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
