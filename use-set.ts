import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { getQuizSet } from "./sets.functions";
import { normalizeSetId } from "./share";
import { applyRemote, useLocalSet } from "./store";
import type { LocalSet, QuizSet, RemoteSet } from "./types";

export type SetAccess =
  | { state: "loading" }
  | { state: "missing" }
  | { state: "error"; retry: () => void }
  | {
      state: "ready";
      set: QuizSet;
      /** Thiết bị này giữ khóa chỉnh sửa (hoặc bộ đề cũ của chính thiết bị). */
      canEdit: boolean;
      /** Bản trong danh sách của thiết bị, nếu có. */
      local: LocalSet | null;
      /** Bản máy chủ vừa tải, nếu có. */
      remote: RemoteSet | null;
    };

/**
 * Bộ đề theo ID trên link: lấy từ danh sách của thiết bị nếu có, còn lại tải từ máy chủ.
 * Chỉ đọc — mở link không bao giờ tạo hay sao chép bộ đề.
 */
export function useSetAccess(setId: string): SetAccess {
  const local = useLocalSet(setId);
  const fetchSet = useServerFn(getQuizSet);
  const remoteId = local?.editKey === undefined && local ? null : (local?.id ?? normalizeSetId(setId));

  const query = useQuery({
    queryKey: ["quiz-set", remoteId],
    queryFn: () => fetchSet({ data: { id: remoteId ?? "" } }),
    enabled: local !== undefined && remoteId !== null,
    staleTime: 15_000,
  });

  const remote = query.data ?? null;
  useEffect(() => {
    if (remote) applyRemote(remote);
  }, [remote]);

  if (local === undefined) return { state: "loading" };
  if (local) return { state: "ready", set: local, canEdit: local.editKey !== null, local, remote };
  if (remoteId === null) return { state: "missing" };
  if (query.isPending) return { state: "loading" };
  if (query.isError) return { state: "error", retry: () => void query.refetch() };
  if (!remote) return { state: "missing" };
  return { state: "ready", set: remote, canEdit: false, local: null, remote };
}
