
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Flag, RotateCcw, X } from "lucide-react";
import { useMemo, useState } from "react";

import { MathText } from "@/components/quiz/MathText";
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
import { Progress } from "@/components/ui/progress";
import { APP_NAME } from "@/lib/brand";
import { gradeQuiz, type AnswerStatus } from "@/lib/quiz/grade";
import { useQuizSet } from "@/lib/quiz/store";
import type { Question, QuizSet } from "@/lib/quiz/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/bo-de/$setId/luyen-tap")({
  head: () => ({
    meta: [
      { title: `Luyện tập – ${APP_NAME}` },
      { name: "description", content: "Làm bài trắc nghiệm, đánh dấu câu cần xem lại và xem điểm." },
      { property: "og:title", content: `Luyện tập – ${APP_NAME}` },
      { property: "og:description", content: "Làm bài trắc nghiệm, đánh dấu câu cần xem lại và xem điểm." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PracticePage,
});

function PracticePage() {
  const { setId } = Route.useParams();
  const set = useQuizSet(setId);

  if (set === undefined) {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-5">
        <div className="h-40 animate-pulse rounded-3xl bg-muted" aria-hidden="true" />
      </main>
    );
  }

  if (set === null || set.questions.length === 0) {
    return (
      <main className="mx-auto grid max-w-2xl justify-items-center gap-3 px-4 pt-10 text-center">
        <h1 className="text-2xl font-bold">
          {set === null ? "Không tìm thấy bộ đề" : "Bộ đề chưa có câu hỏi"}
        </h1>
        <Button asChild>
          {set === null ? (
            <Link to="/">Về danh sách bộ đề</Link>
          ) : (
            <Link to="/bo-de/$setId" params={{ setId }}>
              Nhập câu hỏi
            </Link>
          )}
        </Button>
      </main>
    );
  }

  return <Practice set={set} />;
}

function Practice({ set }: { set: QuizSet }) {
  const [attempt, setAttempt] = useState(0);
  return <Session key={attempt} set={set} onRestart={() => setAttempt((value) => value + 1)} />;
}

function Session({ set, onRestart }: { set: QuizSet; onRestart: () => void }) {
  // Chụp lại danh sách câu lúc bắt đầu để bài đang làm không đổi giữa chừng.
  const [questions] = useState(set.questions);
  const [index, setIndex] = useState(0);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const current = questions[index];
  const answeredCount = questions.filter((question) => responses[question.id]).length;
  const flaggedCount = questions.filter((question) => flagged[question.id]).length;

  if (submitted) {
    return (
      <Result
        set={set}
        questions={questions}
        responses={responses}
        flagged={flagged}
        onRestart={onRestart}
      />
    );
  }
  if (!current) return null;

  const isLast = index === questions.length - 1;
  const isFlagged = flagged[current.id] === true;

  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-4 pb-28 pt-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <Link
          to="/bo-de/$setId"
          params={{ setId: set.id }}
          className="inline-flex min-w-0 items-center gap-1 text-sm font-bold text-secondary-foreground"
        >
          <ChevronLeft className="size-4 shrink-0" />
          <span className="truncate">
            {set.subject}
            {set.chapter ? ` · ${set.chapter}` : ""}
          </span>
        </Link>
        <Button size="sm" onClick={() => setConfirming(true)}>
          Nộp bài
        </Button>
      </div>

      <div className="grid gap-1.5">
        <div className="flex items-center justify-between text-sm font-bold">
          <span role="status">
            Đã làm {answeredCount}/{questions.length} câu
          </span>
          {flaggedCount > 0 ? (
            <span className="inline-flex items-center gap-1 text-warning">
              <Flag className="size-3.5" /> {flaggedCount} câu đánh dấu
            </span>
          ) : null}
        </div>
        <Progress value={(answeredCount / questions.length) * 100} className="h-2.5 bg-secondary" />
      </div>

      <article className="grid gap-4 rounded-3xl border bg-card p-4 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <h1 className="rounded-full bg-secondary px-3 py-1 text-sm font-extrabold text-secondary-foreground">
            Câu {current.number}
          </h1>
          <span className="text-sm text-muted-foreground">
            {index + 1}/{questions.length}
          </span>
        </div>

        <MathText text={current.text} className="text-lg font-semibold leading-relaxed" />

        <div
          role="radiogroup"
          aria-label={`Lựa chọn của câu ${current.number}`}
          className="grid gap-2"
        >
          {current.options.map((option) => {
            const chosen = responses[current.id] === option.key;
            const hasAnswer = current.answer !== null;
            const hasResponded = Boolean(responses[current.id]);
            const isCorrectOption = hasResponded && hasAnswer && option.key === current.answer;
            const isWrongChoice = chosen && hasAnswer && !isCorrectOption;

            return (
              <button
                key={option.key}
                type="button"
                role="radio"
                aria-checked={chosen}
                aria-label={`Chọn ${option.key}`}
                onClick={() => setResponses((value) => ({ ...value, [current.id]: option.key }))}
                className={cn(
                  "grid min-h-14 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border-2 p-3 text-left transition-colors",
                  isCorrectOption && chosen && "border-success bg-success-soft",
                  isWrongChoice && "border-destructive bg-destructive-soft",
                  isCorrectOption && !chosen && "border-success/60 bg-success-soft/40",
                  !hasAnswer && chosen && "border-primary bg-secondary",
                  !chosen && !isCorrectOption && "border-border bg-card hover:bg-accent",
                )}
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold",
                    isCorrectOption && "bg-success text-success-foreground",
                    isWrongChoice && "bg-destructive text-destructive-foreground",
                    !hasAnswer && chosen && "bg-primary text-primary-foreground",
                    !chosen && !isCorrectOption && "bg-secondary text-secondary-foreground",
                  )}
                >
                  {isCorrectOption ? (
                    <Check className="size-4" />
                  ) : isWrongChoice ? (
                    <X className="size-4" />
                  ) : (
                    option.key
                  )}
                </span>
                <MathText text={option.text} />
              </button>
            );
          })}
        </div>

        {responses[current.id] ? (
          <div
            role="status"
            className={cn(
              "grid gap-2 rounded-2xl p-3 text-sm",
              current.answer === null
                ? "bg-muted text-muted-foreground"
                : responses[current.id] === current.answer
                  ? "bg-success-soft text-success"
                  : "bg-destructive-soft text-destructive",
            )}
          >
            <p className="font-bold">
              {current.answer === null
                ? "Câu này chưa có đáp án để chấm."
                : responses[current.id] === current.answer
                  ? "Chính xác! Bé chọn đúng rồi."
                  : `Chưa chính xác. Đáp án đúng là ${current.answer}.`}
            </p>

            {current.explanation ? (
              <div className="grid gap-1">
                <p className="font-bold">Giải thích</p>
                <MathText text={current.explanation} />
              </div>
            ) : null}
          </div>
        ) : null}
      </article>

      <section className="grid gap-2 rounded-3xl border bg-card p-4">
        <h2 className="text-base font-bold">Danh sách câu</h2>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2">
          {questions.map((question, position) => {
            const done = Boolean(responses[question.id]);
            const marked = flagged[question.id] === true;

            return (
              <button
                key={question.id}
                type="button"
                aria-label={`Đến câu ${question.number}${done ? ", đã làm" : ""}${marked ? ", đã đánh dấu" : ""}`}
                aria-current={position === index ? "true" : undefined}
                onClick={() => setIndex(position)}
                className={cn(
                  "relative h-11 rounded-2xl border-2 text-sm font-bold transition-colors",
                  done
                    ? "border-primary-glow bg-secondary text-secondary-foreground"
                    : "border-border bg-card text-muted-foreground",
                  position === index && "border-primary",
                )}
              >
                {question.number}
                {marked ? (
                  <Flag className="absolute -right-1 -top-1 size-4 fill-warning text-warning" />
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-2xl grid-cols-[1fr_auto_1fr] gap-2 px-4 py-3">
          <Button
            variant="outline"
            disabled={index === 0}
            onClick={() => setIndex((value) => Math.max(0, value - 1))}
          >
            <ChevronLeft /> Câu trước
          </Button>

          <Button
            variant={isFlagged ? "default" : "outline"}
            size="icon"
            aria-label={isFlagged ? "Bỏ đánh dấu câu này" : "Đánh dấu xem lại câu này"}
            aria-pressed={isFlagged}
            onClick={() => setFlagged((value) => ({ ...value, [current.id]: !isFlagged }))}
          >
            <Flag />
          </Button>

          {isLast ? (
            <Button onClick={() => setConfirming(true)}>Nộp bài</Button>
          ) : (
            <Button onClick={() => setIndex((value) => Math.min(questions.length - 1, value + 1))}>
              Câu tiếp <ChevronRight />
            </Button>
          )}
        </div>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent className="w-[calc(100%-1.5rem)] rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Nộp bài và xem điểm?</AlertDialogTitle>
            <AlertDialogDescription>
              {answeredCount < questions.length
                ? `Bạn còn ${questions.length - answeredCount} câu chưa làm.`
                : "Bạn đã làm hết các câu."}
              {flaggedCount > 0 ? ` Có ${flaggedCount} câu đang đánh dấu xem lại.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>Làm tiếp</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setSubmitted(true);
                window.scrollTo({ top: 0 });
              }}
            >
              Nộp bài
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

type ResultFilter = "all" | "wrong" | "flagged";

const STATUS_LABEL: Record<AnswerStatus, string> = {
  correct: "Đúng",
  wrong: "Sai",
  unanswered: "Chưa làm",
  ungraded: "Chưa có đáp án để chấm",
};

function Result({
  set,
  questions,
  responses,
  flagged,
  onRestart,
}: {
  set: QuizSet;
  questions: Question[];
  responses: Record<string, string>;
  flagged: Record<string, boolean>;
  onRestart: () => void;
}) {
  const [filter, setFilter] = useState<ResultFilter>("all");
  const result = useMemo(() => gradeQuiz(questions, responses), [questions, responses]);

  const missed = questions.filter((question) => {
    const status = result.statuses[question.id];
    return status === "wrong" || status === "unanswered";
  });

  const marked = questions.filter((question) => flagged[question.id]);
  const shown = filter === "wrong" ? missed : filter === "flagged" ? marked : questions;

  const filters: { id: ResultFilter; label: string; count: number }[] = [
    { id: "all", label: "Tất cả", count: questions.length },
    { id: "wrong", label: "Câu sai", count: missed.length },
    { id: "flagged", label: "Đã đánh dấu", count: marked.length },
  ];

  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-4 pb-16 pt-4">
      <section className="grid justify-items-center gap-2 rounded-3xl bg-gradient-soft p-6 text-center">
        <p className="text-sm font-bold text-secondary-foreground">
          {set.subject}
          {set.chapter ? ` · ${set.chapter}` : ""}
        </p>

        <h1 className="text-xl font-bold">Kết quả bài làm</h1>

        <p className="font-display text-6xl font-extrabold text-primary" data-testid="score">
          {result.score.toLocaleString("vi-VN")}
          <span className="text-2xl text-muted-foreground">/10</span>
        </p>

        <p className="font-bold" role="status">
          Đúng {result.correct}/{result.gradable} câu
        </p>

        <p className="text-sm text-muted-foreground">
          Sai {result.wrong} · Chưa làm {result.unanswered}
          {result.total > result.gradable
            ? ` · ${result.total - result.gradable} câu chưa có đáp án nên không tính điểm`
            : ""}
        </p>

        <div className="mt-2 grid w-full grid-cols-2 gap-2">
          <Button onClick={onRestart}>
            <RotateCcw /> Làm lại
          </Button>

          <Button asChild variant="secondary">
            <Link to="/bo-de/$setId" params={{ setId: set.id }}>
              Về bộ đề
            </Link>
          </Button>
        </div>
      </section>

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

      {shown.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-input bg-card p-6 text-center text-muted-foreground">
          Không có câu nào trong mục này.
        </p>
      ) : null}

      {shown.map((question) => {
        const status = result.statuses[question.id] ?? "ungraded";
        const chosen = responses[question.id];

        return (
          <article
            key={question.id}
            data-status={status}
            className="grid gap-3 rounded-3xl border bg-card p-4 shadow-soft"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-secondary px-3 py-1 text-sm font-extrabold text-secondary-foreground">
                Câu {question.number}
              </span>

              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold",
                  status === "correct" && "bg-success-soft text-success",
                  status === "wrong" && "bg-destructive-soft text-destructive",
                  (status === "unanswered" || status === "ungraded") &&
                    "bg-muted text-muted-foreground",
                )}
              >
                {status === "correct" ? <Check className="size-3.5" /> : null}
                {status === "wrong" ? <X className="size-3.5" /> : null}
                {STATUS_LABEL[status]}
              </span>

              {flagged[question.id] ? (
                <Flag className="size-4 fill-warning text-warning" aria-label="Đã đánh dấu" />
              ) : null}
            </div>

            <MathText text={question.text} className="font-semibold" />

            <ul className="grid gap-1.5">
              {question.options.map((option) => {
                const correct = option.key === question.answer;
                const wrongChoice = option.key === chosen && !correct && question.answer !== null;

                return (
                  <li
                    key={option.key}
                    className={cn(
                      "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-2xl border-2 border-transparent px-3 py-2 text-sm",
                      correct && "border-success bg-success-soft text-success",
                      wrongChoice && "border-destructive bg-destructive-soft text-destructive",
                      !correct && !wrongChoice && "bg-muted",
                    )}
                  >
                    <span className="font-extrabold">{option.key}.</span>
                    <MathText text={option.text} />
                    <span className="shrink-0 text-xs font-bold">
                      {correct ? "Đáp án đúng" : ""}
                      {option.key === chosen ? (correct ? " · Bạn chọn" : "Bạn chọn") : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </article>
        );
      })}
    </main>
  );
}
