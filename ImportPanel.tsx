import { AlertTriangle, FileUp, Loader2 } from "lucide-react";
import { useDeferredValue, useMemo, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { parseQuestions } from "@/lib/quiz/parser";
import { addParsedQuestions } from "@/lib/quiz/store";
import type { ImportSource } from "@/lib/quiz/types";

import { MathText } from "./MathText";

interface Props {
  setId: string;
  /** Gọi sau khi thêm xong; missingAnswers: còn câu chưa có đáp án. */
  onDone: (missingAnswers: boolean) => void;
}

export function ImportPanel({ setId, onDone }: Props) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<ImportSource>("paste");
  const [fileName, setFileName] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const deferred = useDeferredValue(text);
  const parsed = useMemo(() => parseQuestions(deferred), [deferred]);
  const withAnswer = parsed.questions.filter((question) => question.answer).length;

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const name = file.name.toLowerCase();
    const kind: ImportSource | null = name.endsWith(".pdf")
      ? "pdf"
      : name.endsWith(".docx")
        ? "docx"
        : null;
    if (!kind) {
      toast.error("Chỉ hỗ trợ file PDF hoặc DOCX. File .doc cũ hãy lưu lại thành .docx.");
      return;
    }
    setReading(true);
    try {
      const content =
        kind === "pdf"
          ? await (await import("@/lib/quiz/extract-pdf")).extractPdfText(file)
          : await (await import("@/lib/quiz/extract-docx")).extractDocxText(file);
      if (!content.trim()) {
        toast.error(
          kind === "pdf"
            ? "PDF này không có chữ để đọc (có thể là ảnh quét). Hãy dán nội dung câu hỏi vào ô bên dưới."
            : "Không đọc được chữ trong file này.",
        );
        return;
      }
      setText(content);
      setSource(kind);
      setFileName(file.name);
    } catch (error) {
      console.error(error);
      toast.error("Không đọc được file. Hãy thử file khác hoặc dán nội dung vào ô bên dưới.");
    } finally {
      setReading(false);
    }
  };

  const add = () => {
    addParsedQuestions(setId, parsed.questions, source);
    toast.success(`Đã thêm ${parsed.questions.length} câu hỏi vào bộ đề.`);
    setText("");
    setSource("paste");
    setFileName(null);
    onDone(withAnswer < parsed.questions.length);
  };

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-3xl border bg-card p-4 shadow-soft">
        <h2 className="text-lg font-bold">Tải file câu hỏi</h2>
        <input
          ref={input}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          aria-label="Chọn file PDF hoặc DOCX"
          onChange={onFile}
        />
        <Button variant="secondary" size="lg" disabled={reading} onClick={() => input.current?.click()}>
          {reading ? <Loader2 className="animate-spin" /> : <FileUp />}
          {reading ? "Đang đọc file…" : "Chọn file PDF hoặc DOCX"}
        </Button>
        {fileName ? (
          <p className="truncate text-sm text-muted-foreground">Đã đọc: {fileName}</p>
        ) : null}
        {source === "pdf" ? (
          <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-2xl bg-warning-soft p-3 text-sm text-warning">
            <AlertTriangle className="mt-0.5 size-4" />
            <span>
              Công thức trong PDF (phân số, căn, ma trận…) có thể bị đọc không chính xác. Các câu có
              ký hiệu toán sẽ được gắn nhãn “Cần kiểm tra” để bạn xem và sửa lại, hệ thống không tự
              đoán công thức.
            </span>
          </p>
        ) : null}
      </div>

      <div className="grid gap-2 rounded-3xl border bg-card p-4 shadow-soft">
        <Label htmlFor="import-text" className="text-lg font-bold">
          {fileName ? "Nội dung đọc được — sửa nếu cần" : "Hoặc dán nội dung câu hỏi"}
        </Label>
        <Textarea
          id="import-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={10}
          placeholder={"Câu 1.1: Mệnh đề ¬(p ∧ q) tương đương với\nA. ¬p ∨ ¬q\nB. ¬p ∧ ¬q\nC. p → q\nD. p ↔ q\n\nCâu 1.2: …"}
          className="rounded-xl font-mono text-sm"
        />
        <p className="text-sm text-muted-foreground">
          Mỗi câu bắt đầu bằng “Câu 1:” hoặc “1.”, lựa chọn bắt đầu bằng “A.”, “B.”… Đáp án có sẵn
          (dòng “Đáp án: B”, dấu * trước lựa chọn, chữ đậm/tô màu trong DOCX, hoặc bảng đáp án cuối
          file) sẽ được tự nhận.
        </p>
      </div>

      {text.trim() ? (
        <div className="grid gap-3 rounded-3xl border bg-card p-4 shadow-soft">
          {parsed.questions.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Chưa tách được câu nào. Hãy kiểm tra mỗi câu có bắt đầu bằng “Câu 1:” hoặc “1.” không.
            </p>
          ) : (
            <>
              <p className="font-bold" role="status">
                Tìm thấy {parsed.questions.length} câu hỏi · {withAnswer} câu đã có đáp án
              </p>
              <ul className="grid max-h-72 gap-2 overflow-y-auto">
                {parsed.questions.map((question, index) => (
                  <li key={index} className="rounded-2xl bg-muted p-3 text-sm">
                    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
                      <span className="font-extrabold text-secondary-foreground">
                        {question.number}
                      </span>
                      <MathText text={question.text} className="font-semibold" />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {question.options.length} lựa chọn ·{" "}
                      {question.answer ? `Đáp án ${question.answer}` : "chưa có đáp án"}
                    </p>
                  </li>
                ))}
              </ul>
              <Button size="lg" onClick={add}>
                Thêm {parsed.questions.length} câu vào bộ đề
              </Button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
