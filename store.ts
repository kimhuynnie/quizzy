import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { needsReview, type ParsedQuestion } from "./parser";
import { createQuizSet, deleteQuizSet, saveQuizSet } from "./sets.functions";
import type { ImportSource, LocalSet, Question, RemoteSet } from "./types";

// Danh sách bộ đề của thiết bị này. Bản chính nằm trên máy chủ; mỗi thay đổi ở đây
// được đánh dấu dirty rồi đẩy lên máy chủ, mất mạng thì đẩy lại sau.
const STORAGE_KEY = "on-tap-trac-nghiem.sets.v1";
const PUSH_DELAY_MS = 700;

let cache: LocalSet[] | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function read(): LocalSet[] {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed)
      ? (parsed as LocalSet[]).map((set) => ({
          ...set,
          version: set.version ?? 0,
          dirty: set.dirty ?? false,
        }))
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(next: LocalSet[]) {
  cache = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    toast.error("Không lưu được trên thiết bị: bộ nhớ trình duyệt đã đầy hoặc bị chặn.");
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const serverSnapshot = () => null;

/** null khi chưa đọc xong dữ liệu trên trình duyệt. */
export function useQuizSets(): LocalSet[] | null {
  return useSyncExternalStore(subscribe, read, serverSnapshot);
}

/** undefined: chưa đọc xong; null: thiết bị này chưa có bộ đề đó. */
export function useLocalSet(id: string): LocalSet | null | undefined {
  const sets = useQuizSets();
  if (sets === null) return undefined;
  return sets.find((set) => set.id === id || set.legacyId === id) ?? null;
}

/** Bộ đề trong danh sách của thiết bị này (tên cũ, các trang hiện tại đang dùng). */
export const useQuizSet = useLocalSet;

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ---------- Đồng bộ lên máy chủ ----------

export type SyncStatus = "saved" | "saving" | "error";

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const saving = new Set<string>();
const failed = new Set<string>();

function statusOf(id: string): SyncStatus {
  if (saving.has(id)) return "saving";
  if (failed.has(id)) return "error";
  const set = read().find((item) => item.id === id);
  if (!set) return "saved";
  // Bộ đề cũ đang chờ đưa lên máy chủ, hoặc có thay đổi đang chờ gửi.
  if (set.editKey === undefined || (set.dirty && set.editKey)) return "saving";
  return "saved";
}

export function useSyncStatus(id: string): SyncStatus {
  return useSyncExternalStore(
    subscribe,
    () => statusOf(id),
    () => "saved",
  );
}

function schedulePush(id: string) {
  const existing = timers.get(id);
  if (existing) clearTimeout(existing);
  timers.set(
    id,
    setTimeout(() => void push(id), PUSH_DELAY_MS),
  );
}

async function push(id: string) {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  if (saving.has(id)) {
    schedulePush(id);
    return;
  }
  const set = read().find((item) => item.id === id);
  if (!set || !set.editKey || !set.dirty) return;
  const stamp = set.updatedAt;
  saving.add(id);
  failed.delete(id);
  emit();
  try {
    const result = await saveQuizSet({
      data: {
        id,
        editKey: set.editKey,
        subject: set.subject,
        chapter: set.chapter,
        questions: set.questions,
      },
    });
    if (!result.ok) throw new Error(result.reason);
    saving.delete(id);
    write(
      read().map((item) =>
        item.id === id
          ? { ...item, version: result.version, dirty: item.updatedAt !== stamp }
          : item,
      ),
    );
    if (read().find((item) => item.id === id)?.dirty) schedulePush(id);
  } catch (error) {
    console.error(error);
    saving.delete(id);
    failed.add(id);
    emit();
  }
}

/** Thử lưu lại bộ đề đang báo lỗi. */
export function retrySync(id: string) {
  const set = read().find((item) => item.id === id);
  if (!set) return;
  if (set.editKey === undefined) void uploadLegacySets();
  else void push(id);
}

let uploading = false;

/** Đưa các bộ đề tạo trước đây (chỉ nằm trên trình duyệt) lên máy chủ, mỗi bộ đúng một lần. */
async function uploadLegacySets() {
  if (uploading) return;
  uploading = true;
  const run = async () => {
    cache = null; // Tab khác có thể vừa đưa lên xong.
    for (const legacy of read().filter((set) => set.editKey === undefined)) {
      failed.delete(legacy.id);
      try {
        const created = await createQuizSet({
          data: {
            subject: legacy.subject || "Chưa đặt tên môn",
            chapter: legacy.chapter,
            questions: legacy.questions,
          },
        });
        write(
          read().map((item) =>
            item.id === legacy.id
              ? {
                  ...item,
                  id: created.set.id,
                  legacyId: legacy.id,
                  editKey: created.editKey,
                  version: created.set.version,
                  // Sửa trong lúc đang gửi thì còn phải gửi tiếp.
                  dirty: item.updatedAt !== legacy.updatedAt,
                }
              : item,
          ),
        );
        if (read().find((item) => item.id === created.set.id)?.dirty) schedulePush(created.set.id);
      } catch (error) {
        console.error(error);
        failed.add(legacy.id);
        emit();
      }
    }
  };
  try {
    if (typeof navigator !== "undefined" && "locks" in navigator) {
      await navigator.locks.request("on-tap-trac-nghiem.upload", run);
    } else {
      await run();
    }
  } finally {
    uploading = false;
  }
}

function flushPending() {
  for (const id of Array.from(timers.keys())) void push(id);
}

function resumeSync() {
  void uploadLegacySets();
  for (const set of read()) if (set.dirty && set.editKey) void push(set.id);
}

/** Gọi một lần ở gốc ứng dụng: gửi những gì còn dang dở và gửi lại khi có mạng. */
export function useQuizSync() {
  useEffect(() => {
    resumeSync();
    const onHidden = () => {
      if (document.visibilityState === "hidden") flushPending();
    };
    window.addEventListener("online", resumeSync);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("online", resumeSync);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, []);
}

// ---------- Tạo, nhân bản, nhận bộ đề từ máy chủ ----------

/** Tạo bộ đề mới trên máy chủ rồi thêm vào danh sách của thiết bị. Trả về ID. */
export async function createSet(
  subject: string,
  chapter: string,
  questions: Question[] = [],
): Promise<string> {
  const created = await createQuizSet({
    data: { subject: subject.trim(), chapter: chapter.trim(), questions },
  });
  write([
    { ...created.set, editKey: created.editKey, dirty: false },
    ...read().filter((set) => set.id !== created.set.id),
  ]);
  return created.set.id;
}

/** Nhân bản: bộ đề mới, ID mới, câu hỏi được sao chép với mã câu mới. */
export function cloneSet(
  source: { questions: Question[] },
  subject: string,
  chapter: string,
): Promise<string> {
  return createSet(
    subject,
    chapter,
    source.questions.map((question) => ({ ...question, id: newId() })),
  );
}

/** Cập nhật bản trên thiết bị theo máy chủ, trừ khi thiết bị đang có thay đổi chưa gửi. */
export function applyRemote(remote: RemoteSet) {
  const local = read().find((set) => set.id === remote.id);
  if (!local || local.dirty || remote.version <= local.version) return;
  write(read().map((set) => (set.id === remote.id ? { ...set, ...remote, dirty: false } : set)));
}

/** Ghim một bộ đề chỉ xem vào danh sách của thiết bị (không tạo bản sao trên máy chủ). */
export function keepSet(remote: RemoteSet) {
  if (read().some((set) => set.id === remote.id)) return;
  write([{ ...remote, editKey: null, dirty: false }, ...read()]);
}

/** Nhận quyền chỉnh sửa sau khi máy chủ xác nhận khóa. */
export function grantEdit(remote: RemoteSet, editKey: string) {
  const existing = read().find((set) => set.id === remote.id);
  if (existing) {
    write(read().map((set) => (set.id === remote.id ? { ...set, editKey } : set)));
  } else {
    write([{ ...remote, editKey, dirty: false }, ...read()]);
  }
}

/** Xóa khỏi thiết bị; người có quyền sửa thì xóa luôn trên máy chủ. */
export async function deleteSet(id: string): Promise<void> {
  const set = read().find((item) => item.id === id);
  if (!set) return;
  if (set.editKey) {
    const result = await deleteQuizSet({ data: { id, editKey: set.editKey } });
    if (!result.ok && result.reason === "forbidden") throw new Error("forbidden");
  }
  failed.delete(id);
  write(read().filter((item) => item.id !== id));
}

// ---------- Sửa nội dung ----------

function mutateSet(id: string, change: (set: LocalSet) => LocalSet) {
  const target = read().find((set) => set.id === id);
  // Bộ đề chỉ xem không bao giờ bị sửa trên thiết bị.
  if (!target || target.editKey === null) return;
  write(
    read().map((set) =>
      set.id === id ? { ...change(set), updatedAt: Date.now(), dirty: true } : set,
    ),
  );
  if (target.editKey) schedulePush(id);
}

export function renameSet(id: string, subject: string, chapter: string) {
  mutateSet(id, (set) => ({ ...set, subject: subject.trim(), chapter: chapter.trim() }));
}

export function addParsedQuestions(id: string, parsed: ParsedQuestion[], source: ImportSource) {
  const added: Question[] = parsed.map((question) => ({
    ...question,
    id: newId(),
    needsReview: needsReview(question, source),
  }));
  mutateSet(id, (set) => ({ ...set, questions: [...set.questions, ...added] }));
}

export function saveQuestion(id: string, question: Question) {
  mutateSet(id, (set) => {
    const exists = set.questions.some((item) => item.id === question.id);
    return {
      ...set,
      questions: exists
        ? set.questions.map((item) => (item.id === question.id ? question : item))
        : [...set.questions, question],
    };
  });
}

export function deleteQuestion(id: string, questionId: string) {
  mutateSet(id, (set) => ({
    ...set,
    questions: set.questions.filter((item) => item.id !== questionId),
  }));
}

export function replaceQuestions(id: string, questions: Question[]) {
  mutateSet(id, (set) => ({ ...set, questions }));
}
