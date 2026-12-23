import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";

import { SET_ID_ALPHABET, SET_ID_LENGTH } from "./share";
import type { Question, RemoteSet } from "./types";

// Bảng quiz_sets không có policy cho trình duyệt: mọi truy cập đi qua đây.
// Biết ID thì được đọc; ghi và xóa phải kèm khóa chỉnh sửa khớp với edit_key_hash.

const COLUMNS = "id, subject, chapter, questions, version, created_at, updated_at" as const;

function randomSetId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SET_ID_LENGTH));
  return Array.from(bytes, (byte) => SET_ID_ALPHABET[byte & 31]).join("");
}

function randomEditKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

interface Row {
  id: string;
  subject: string;
  chapter: string;
  questions: Json;
  version: number;
  created_at: string;
  updated_at: string;
}

function toRemote(row: Row): RemoteSet {
  return {
    id: row.id,
    subject: row.subject,
    chapter: row.chapter,
    questions: (Array.isArray(row.questions) ? row.questions : []) as unknown as Question[],
    version: row.version,
    createdAt: Date.parse(row.created_at),
    updatedAt: Date.parse(row.updated_at),
  };
}

export async function fetchSet(id: string): Promise<RemoteSet | null> {
  const { data, error } = await supabaseAdmin
    .from("quiz_sets")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`quiz_sets read failed: ${error.message}`);
  return data ? toRemote(data) : null;
}

export async function insertSet(input: {
  subject: string;
  chapter: string;
  questions: Question[];
}): Promise<{ set: RemoteSet; editKey: string }> {
  const editKey = randomEditKey();
  const edit_key_hash = await hashKey(editKey);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const { data, error } = await supabaseAdmin
      .from("quiz_sets")
      .insert({
        id: randomSetId(),
        edit_key_hash,
        subject: input.subject,
        chapter: input.chapter,
        questions: input.questions as unknown as Json[],
      })
      .select(COLUMNS)
      .single();
    if (data) return { set: toRemote(data), editKey };
    // 23505: trùng ID, thử ID khác.
    if (error.code !== "23505") throw new Error(`quiz_sets insert failed: ${error.message}`);
  }
  throw new Error("quiz_sets insert failed: could not allocate an id");
}

export type WriteFailure = "missing" | "forbidden";

async function authorize(id: string, editKey: string): Promise<{ version: number } | WriteFailure> {
  const { data, error } = await supabaseAdmin
    .from("quiz_sets")
    .select("edit_key_hash, version")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`quiz_sets read failed: ${error.message}`);
  if (!data) return "missing";
  if (!sameHash(data.edit_key_hash, await hashKey(editKey))) return "forbidden";
  return { version: data.version };
}

export async function canEditSet(id: string, editKey: string): Promise<boolean> {
  return typeof (await authorize(id, editKey)) === "object";
}

export async function updateSet(input: {
  id: string;
  editKey: string;
  subject: string;
  chapter: string;
  questions: Question[];
}): Promise<{ version: number } | WriteFailure> {
  const access = await authorize(input.id, input.editKey);
  if (typeof access === "string") return access;
  const version = access.version + 1;
  const { error } = await supabaseAdmin
    .from("quiz_sets")
    .update({
      subject: input.subject,
      chapter: input.chapter,
      questions: input.questions as unknown as Json[],
      version,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.id);
  if (error) throw new Error(`quiz_sets update failed: ${error.message}`);
  return { version };
}

export async function removeSet(id: string, editKey: string): Promise<true | WriteFailure> {
  const access = await authorize(id, editKey);
  if (typeof access === "string") return access;
  const { error } = await supabaseAdmin.from("quiz_sets").delete().eq("id", id);
  if (error) throw new Error(`quiz_sets delete failed: ${error.message}`);
  return true;
}
