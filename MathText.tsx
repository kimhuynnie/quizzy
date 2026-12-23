import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo } from "react";

import { cn } from "@/lib/utils";

const MATH = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$[^$]+?\$)/g;

type Part = { kind: "text"; value: string } | { kind: "math"; html: string } | { kind: "raw"; value: string };

function toParts(text: string): Part[] {
  // split với nhóm bắt: vị trí lẻ là công thức, vị trí chẵn là chữ thường.
  return text
    .split(MATH)
    .map((piece, index): Part => {
      if (index % 2 === 0) return { kind: "text", value: piece };
      const display = piece.startsWith("$$") || piece.startsWith("\\[");
      const trim = piece.startsWith("$$") || piece.startsWith("\\") ? 2 : 1;
      const tex = piece.slice(trim, -trim);
      try {
        return {
          kind: "math",
          html: katex.renderToString(tex, {
            displayMode: display,
            throwOnError: true,
            strict: "ignore",
          }),
        };
      } catch {
        // Không hiển thị được thì để nguyên văn cho người dùng kiểm tra, không tự đoán.
        return { kind: "raw", value: piece };
      }
    })
    .filter((part) => part.kind === "math" || part.value !== "");
}

/** Hiển thị văn bản giữ nguyên xuống dòng, công thức giữa $...$ được dựng bằng KaTeX. */
export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = useMemo(() => toParts(text), [text]);

  return (
    <span className={cn("math-text block max-w-full overflow-x-auto whitespace-pre-wrap break-words", className)}>
      {parts.map((part, index) => {
        if (part.kind === "text") return <Fragment key={index}>{part.value}</Fragment>;
        if (part.kind === "raw") {
          return (
            <span
              key={index}
              title="Chưa hiển thị được công thức này"
              className="rounded bg-warning-soft px-1 font-mono text-[0.9em] text-warning"
            >
              {part.value}
            </span>
          );
        }
        return <span key={index} dangerouslySetInnerHTML={{ __html: part.html }} />;
      })}
    </span>
  );
}
