import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Pencil, Play } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { AnswerPanel } from "@/components/quiz/AnswerPanel";
import { ImportPanel } from "@/components/quiz/ImportPanel";
import { QuestionList } from "@/components/quiz/QuestionList";
import { SetFormDialog } from "@/components/quiz/SetFormDialog";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";
import { renameSet, useQuizSet } from "@/lib/quiz/store";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "cau-hoi", label: "Câu hỏi" },
  { id: "nhap", label: "Nhập câu hỏi" },
  { id: "dap-an", label: "Đáp án" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export const Route = createFileRoute("/bo-de/$setId/")({
  validateSearch: z.object({ tab: z.string().optional() }),
  head: () => ({
    meta: [
      { title: `Bộ đề – ${APP_NAME}` },
      { name: "description", content: "Nhập câu hỏi, đáp án và chỉnh sửa nội dung bộ đề." },
      { property: "og:title", content: `Bộ đề – ${APP_NAME}` },
      { property: "og:description", content: "Nhập câu hỏi, đáp án và chỉnh sửa nội dung bộ đề." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SetPage,
});

function SetPage() {
  const { setId } = Route.useParams();
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const set = useQuizSet(setId);
  const [renaming, setRenaming] = useState(false);

  if (set === undefined) {
    return (
      <main className="mx-auto max-w-2xl px-4 pt-5">
        <div className="h-32 animate-pulse rounded-3xl bg-muted" aria-hidden="true" />
      </main>
    );
  }

  if (set === null) {
    return (
      <main className="mx-auto grid max-w-2xl justify-items-center gap-3 px-4 pt-10 text-center">
        <h1 className="text-2xl font-bold">Không tìm thấy bộ đề</h1>
        <p className="text-muted-foreground">Bộ đề này không có trong trình duyệt của bạn.</p>
        <Button asChild>
          <Link to="/">Về danh sách bộ đề</Link>
        </Button>
      </main>
    );
  }

  const active: TabId =
    TABS.find((item) => item.id === tab)?.id ?? (set.questions.length === 0 ? "nhap" : "cau-hoi");
  const go = (next: TabId) => void navigate({ to: ".", search: { tab: next }, replace: true });

  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-4 pb-16 pt-4">
      <Link to="/" className="inline-flex items-center gap-1 justify-self-start text-sm font-bold text-secondary-foreground">
        <ChevronLeft className="size-4" /> Tất cả bộ đề
      </Link>

      <section className="grid gap-3 rounded-3xl bg-gradient-soft p-4">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-secondary-foreground">{set.subject}</p>
            <h1 className="text-2xl font-extrabold leading-tight">
              {set.chapter || "Chưa đặt tên chương"}
            </h1>
            <p className="text-sm text-muted-foreground">{set.questions.length} câu hỏi</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Đổi tên bộ đề" onClick={() => setRenaming(true)}>
            <Pencil />
          </Button>
        </div>
        {set.questions.length > 0 ? (
          <Button asChild size="lg">
            <Link to="/bo-de/$setId/luyen-tap" params={{ setId: set.id }}>
              <Play /> Bắt đầu luyện tập
            </Link>
          </Button>
        ) : null}
      </section>

      <div role="tablist" aria-label="Phần của bộ đề" className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active === item.id}
            onClick={() => go(item.id)}
            className={cn(
              "h-10 rounded-full px-2 text-sm font-bold transition-colors",
              active === item.id
                ? "bg-card text-primary shadow-soft"
                : "text-muted-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {active === "cau-hoi" ? <QuestionList set={set} onImport={() => go("nhap")} /> : null}
      {active === "nhap" ? (
        <ImportPanel setId={set.id} onDone={(missing) => go(missing ? "dap-an" : "cau-hoi")} />
      ) : null}
      {active === "dap-an" ? <AnswerPanel set={set} /> : null}

      <SetFormDialog
        open={renaming}
        onOpenChange={setRenaming}
        title="Đổi tên bộ đề"
        submitLabel="Lưu"
        initialSubject={set.subject}
        initialChapter={set.chapter}
        onSubmit={(subject, chapter) => renameSet(set.id, subject, chapter)}
      />
    </main>
  );
}
