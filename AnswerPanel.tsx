import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { applyAnswers } from "@/lib/quiz/parser";
import { replaceQuestions } from "@/lib/quiz/store";
import type { QuizSet } from "@/lib/quiz/types";
import { cn } from "@/lib/utils";

const DEFAULT_KEYS = ["A", "B", "C", "D"];

export function AnswerPanel({ set }: { set: QuizSet }) {
  const [text, setText] = useState("");
  const answered = set.questions.filter((question) => question.answer).length;

  const apply = () => {
    const result = applyAnswers(set.questions, text);
    if (result.applied === 0) {
      toast.error("Không khớp được đáp án nào. Hãy nhập theo dạng “1.1: B”, mỗi câu một dòng.");
      return;
    }
    replaceQuestions(set.id, result.questions);
    setText("");
    if (result.unmatched.length > 0) {
      toast.warning(
        `Đã cập nhật ${result.applied} câu. Không tìm thấy câu: ${result.unmatched.join(", ")}.`,
      );
    } else {
      toast.success(`Đã cập nhật đáp án cho ${result.applied} câu.`);
    }
  };

  const setAnswer = (questionId: string, key: string) => {
    replaceQuestions(
      set.id,
      set.questions.map((question) =>
        question.id === questionId
          ? { ...question, answer: question.answer === key ? null : key }
          : question,
      ),
    );
  };

  if (set.questions.length === 0) {
    return (
      <p className="rounded-3xl border border-dashed border-input bg-card p-6 text-center text-muted-foreground">
        Hãy nhập câu hỏi trước rồi quay lại nhập đáp án nhé.
      </p>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 rounded-3xl border bg-card p-4 shadow-soft">
        <Label htmlFor="answer-text" className="text-lg font-bold">
          Nhập đáp án hàng loạt
        </Label>
        <Textarea
          id="answer-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={6}
          placeholder={"1.1: B\n1.2: A\n1.3: D"}
          className="rounded-xl font-mono text-base"
        />
        <p className="text-sm text-muted-foreground">
          Mỗi dòng một câu theo dạng “số câu: đáp án”. Đáp án đã có sẽ được thay bằng đáp án mới.
        </p>
        <Button size="lg" onClick={apply} disabled={!text.trim()}>
          Áp dụng đáp án
        </Button>
      </div>

      <div className="grid gap-3 rounded-3xl border bg-card p-4 shadow-soft">
        <div>
          <h2 className="text-lg font-bold">Đáp án từng câu</h2>
          <p className="text-sm text-muted-foreground" role="status">
            Đã có đáp án {answered}/{set.questions.length} câu. Chạm vào chữ cái để sửa.
          </p>
        </div>
        <ul className="grid gap-2">
          {set.questions.map((question) => {
            const keys =
              question.options.length > 0
                ? question.options.map((option) => option.key)
                : DEFAULT_KEYS;
            return (
              <li
                key={question.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-2xl bg-muted px-3 py-2"
              >
                <span className="truncate font-bold">Câu {question.number}</span>
                <div className="flex shrink-0 gap-1.5">
                  {keys.map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-label={`Câu ${question.number}: đáp án ${key}`}
                      aria-pressed={question.answer === key}
                      onClick={() => setAnswer(question.id, key)}
                      className={cn(
                        "size-10 rounded-full border-2 text-sm font-extrabold transition-colors",
                        question.answer === key
                          ? "border-success bg-success text-success-foreground"
                          : "border-input bg-card text-secondary-foreground",
                      )}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
