import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  chapterSchema,
  editKeySchema,
  questionsSchema,
  setIdSchema,
  subjectSchema,
} from "./schema";
import { canEditSet, fetchSet, insertSet, removeSet, updateSet } from "./sets.server";

/** Đọc bộ đề theo ID. Ai có ID/link đều đọc được; không bao giờ trả về khóa chỉnh sửa. */
export const getQuizSet = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: setIdSchema }).parse(data))
  .handler(async ({ data }) => fetchSet(data.id));

/** Tạo bộ đề mới (kể cả bản nhân bản). Khóa chỉnh sửa chỉ được trả về một lần ở đây. */
export const createQuizSet = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ subject: subjectSchema, chapter: chapterSchema, questions: questionsSchema })
      .parse(data),
  )
  .handler(async ({ data }) => insertSet(data));

export const checkEditKey = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: setIdSchema, editKey: editKeySchema }).parse(data))
  .handler(async ({ data }) => ({ ok: await canEditSet(data.id, data.editKey) }));

export const saveQuizSet = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        id: setIdSchema,
        editKey: editKeySchema,
        subject: subjectSchema,
        chapter: chapterSchema,
        questions: questionsSchema,
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const result = await updateSet(data);
    return typeof result === "string"
      ? { ok: false as const, reason: result }
      : { ok: true as const, version: result.version };
  });

export const deleteQuizSet = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: setIdSchema, editKey: editKeySchema }).parse(data))
  .handler(async ({ data }) => {
    const result = await removeSet(data.id, data.editKey);
    return result === true ? { ok: true as const } : { ok: false as const, reason: result };
  });
