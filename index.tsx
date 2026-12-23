import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BookHeart, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SetFormDialog } from "@/components/quiz/SetFormDialog";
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
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";
import { createSet, deleteSet, useQuizSets } from "@/lib/quiz/store";
import type { QuizSet } from "@/lib/quiz/types";

const TITLE = `${APP_NAME} – Ôn tập trắc nghiệm`;
const DESCRIPTION =
  "Nhập câu hỏi từ PDF, DOCX hoặc dán nội dung, thêm đáp án rồi luyện tập và chấm điểm ngay trên điện thoại. Hỗ trợ công thức Toán kinh tế và ký hiệu Logic.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const STEPS = ["Nhập câu hỏi", "Nhập đáp án", "Kiểm tra nội dung", "Luyện tập & chấm điểm"];

function Home() {
  const sets = useQuizSets();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<QuizSet | null>(null);

  const groups = new Map<string, QuizSet[]>();
  for (const set of sets ?? []) {
    const list = groups.get(set.subject) ?? [];
    list.push(set);
    groups.set(set.subject, list);
  }

  return (
    <main className="mx-auto grid max-w-2xl gap-5 px-4 pb-16 pt-5">
      <section className="grid gap-3 rounded-3xl bg-gradient-soft p-5">
        <h1 className="text-3xl font-extrabold leading-tight text-secondary-foreground">
          Ôn trắc nghiệm thật nhẹ nhàng
        </h1>
        <p className="text-muted-foreground">{APP_TAGLINE}.</p>
        <Button size="lg" className="justify-self-start" onClick={() => setCreating(true)}>
          <Plus /> Tạo bộ đề mới
        </Button>
      </section>

      {sets === null ? (
        <div className="h-28 animate-pulse rounded-3xl bg-muted" aria-hidden="true" />
      ) : sets.length === 0 ? (
        <section className="grid gap-3 rounded-3xl border border-dashed border-input bg-card p-5">
          <div className="flex items-center gap-2">
            <BookHeart className="size-6 shrink-0 text-primary" />
            <h2 className="text-xl font-bold">Chưa có bộ đề nào</h2>
          </div>
          <p className="text-muted-foreground">Tạo bộ đề đầu tiên rồi làm theo 4 bước:</p>
          <ol className="grid gap-2">
            {STEPS.map((step, index) => (
              <li key={step} className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-extrabold text-secondary-foreground">
                  {index + 1}
                </span>
                <span className="font-semibold">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        Array.from(groups.entries()).map(([subject, items]) => (
          <section key={subject} className="grid gap-3">
            <h2 className="px-1 text-xl font-bold">{subject}</h2>
            {items.map((set) => {
              const answered = set.questions.filter((question) => question.answer).length;
              return (
                <article key={set.id} className="grid gap-3 rounded-3xl border bg-card p-4 shadow-soft">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-bold">{set.chapter || "Chưa đặt tên chương"}</h3>
                      <p className="text-sm text-muted-foreground">
                        {set.questions.length} câu hỏi · {answered} câu có đáp án
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Xóa bộ đề ${set.subject} ${set.chapter}`}
                      onClick={() => setRemoving(set)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {set.questions.length > 0 ? (
                      <Button asChild>
                        <Link to="/bo-de/$setId/luyen-tap" params={{ setId: set.id }}>
                          <Play /> Luyện tập
                        </Link>
                      </Button>
                    ) : (
                      <Button disabled>
                        <Play /> Luyện tập
                      </Button>
                    )}
                    <Button asChild variant="secondary">
                      <Link to="/bo-de/$setId" params={{ setId: set.id }}>
                        <Pencil /> Mở bộ đề
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </section>
        ))
      )}

      <SetFormDialog
        open={creating}
        onOpenChange={setCreating}
        title="Tạo bộ đề mới"
        submitLabel="Tạo bộ đề"
        onSubmit={(subject, chapter) => {
          createSet(subject, chapter)
            .then((id) => navigate({ to: "/bo-de/$setId", params: { setId: id } }))
            .catch((error: unknown) => {
              console.error(error);
              toast.error("Chưa tạo được bộ đề. Hãy kiểm tra mạng rồi thử lại.");
            });
        }}
      />

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent className="w-[calc(100%-1.5rem)] rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa bộ đề này?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.subject} {removing?.chapter ? `– ${removing.chapter}` : ""} cùng{" "}
              {removing?.questions.length ?? 0} câu hỏi sẽ bị xóa khỏi trình duyệt này.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (removing) {
                  deleteSet(removing.id).catch((error: unknown) => {
                    console.error(error);
                    toast.error("Chưa xóa được bộ đề. Hãy thử lại.");
                  });
                }
                setRemoving(null);
              }}
            >
              Xóa bộ đề
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
