import { AlertTriangle, Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { deleteQuestion, saveQuestion } from "@/lib/quiz/store";
import type { Question, QuizSet } from "@/lib/quiz/types";
import { cn } from "@/lib/utils";

import { MathText } from "./MathText";
import { QuestionEditor } from "./QuestionEditor";

type Filter = "all" | "review" | "missing";

export function QuestionList({ set, onImport }: { set: QuizSet; onImport: () => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<Question | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [removing, setRemoving] = useState<Question | null>(null);

  const review = set.questions.filter((question) => question.needsReview);
  const missing = set.questions.filter((question) => !question.answer);
  const shown = filter === "review" ? review : filter === "missing" ? missing : set.questions;

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "Tất cả", count: set.questions.length },
    { id: "review", label: "Cần kiểm tra", count: review.length },
    { id: "missing", label: "Chưa có đáp án", count: missing.length },
  ];

  const openEditor = (question: Question | null) => {
    setEditing(question);
    setEditorOpen(true);
  };

  return (
    <div className="grid gap-3">
      {set.questions.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-3xl border border-dashed border-input bg-card p-6 text-center">
          <p className="text-muted-foreground">Bộ đề chưa có câu hỏi nào.</p>
          <Button onClick={onImport}>Nhập câu hỏi</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={cn(
                "h-9 rounded-full border px-3 text-sm font-bold transition-colors",
                filter === item.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card text-secondary-foreground",
              )}
            >
              {item.label} ({item.count})
            </button>
          ))}
        </div>
      )}

      {shown.map((question) => (
        <article key={question.id} className="grid gap-3 rounded-3xl border bg-card p-4 shadow-soft">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="rounded-full bg-secondary px-3 py-1 text-sm font-extrabold text-secondary-foreground">
                Câu {question.number}
              </span>
              {question.needsReview ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-bold text-warning">
                  <AlertTriangle className="size-3.5" /> Cần kiểm tra
                </span>
              ) : null}
              {!question.answer ? (
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">
                  Chưa có đáp án
                </span>
              ) : null}
            </div>
            <div className="flex shrink-0">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Sửa câu ${question.number}`}
                onClick={() => openEditor(question)}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Xóa câu ${question.number}`}
                onClick={() => setRemoving(question)}
              >
                <Trash2 />
              </Button>
            </div>
          </div>
          <MathText text={question.text} className="font-semibold" />
          <ul className="grid gap-1.5">
            {question.options.map((option) => {
              const correct = option.key === question.answer;
              return (
                <li
                  key={option.key}
                  className={cn(
                    "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-2xl px-3 py-2 text-sm",
                    correct ? "bg-success-soft text-success" : "bg-muted",
                  )}
                >
                  <span className="font-extrabold">{option.key}.</span>
                  <MathText text={option.text} />
                  {correct ? <Check className="size-4 shrink-0" aria-label="Đáp án đúng" /> : null}
                </li>
              );
            })}
          </ul>
        </article>
      ))}

      {set.questions.length > 0 ? (
        <Button variant="secondary" onClick={() => openEditor(null)}>
          <Plus /> Thêm câu hỏi
        </Button>
      ) : null}

      <QuestionEditor
        open={editorOpen}
        onOpenChange={setEditorOpen}
        question={editing}
        defaultNumber={String(set.questions.length + 1)}
        onSave={(question) => saveQuestion(set.id, question)}
      />

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent className="w-[calc(100%-1.5rem)] rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa câu {removing?.number}?</AlertDialogTitle>
            <AlertDialogDescription>Câu hỏi sẽ bị xóa khỏi bộ đề này.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removing) deleteQuestion(set.id, removing.id);
                setRemoving(null);
              }}
            >
              Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
