import { parseMessageText, type TextRun } from "@/lib/assistant/message-text";

function Runs({ runs, animated }: { runs: readonly TextRun[]; animated: boolean }) {
  return runs.map((run) => (
    <span key={run.key} className={animated ? "animate-fade-in" : undefined}>
      {run.text}
    </span>
  ));
}

/** Chữ của mô hình: chỉ đoạn và danh sách. React tự thoát ký tự, không có đường nào tới HTML. */
export function MessageText({ content, cuts, animated }: { content: string; cuts: readonly number[]; animated: boolean }) {
  return parseMessageText(content, cuts).map((block) =>
    block.kind === "list" ? (
      <ul key={block.key} className="flex list-disc flex-col gap-1 pl-5 marker:text-text-muted">
        {block.items.map((item) => (
          <li key={item.key}>
            <Runs runs={item.runs} animated={animated} />
          </li>
        ))}
      </ul>
    ) : (
      <p key={block.key} className="whitespace-pre-line">
        <Runs runs={block.runs} animated={animated} />
      </p>
    ),
  );
}
