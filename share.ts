/** ID bộ đề: 10 ký tự, bỏ 0, 1, I, O để không nhầm khi gõ tay. */
export const SET_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const SET_ID_LENGTH = 10;
const SET_ID_PATTERN = /^[2-9A-HJ-NP-Z]{10}$/;
const EDIT_KEY_PATTERN = /^[0-9a-f]{32}$/;

/** Chuẩn hóa ID người dùng gõ (chữ thường, dấu cách, gạch nối); null nếu không hợp lệ. */
export function normalizeSetId(value: string): string | null {
  const cleaned = value.toUpperCase().replace(/[^0-9A-Z]/g, "");
  return SET_ID_PATTERN.test(cleaned) ? cleaned : null;
}

export function isEditKey(value: string): boolean {
  return EDIT_KEY_PATTERN.test(value);
}

export interface SetReference {
  id: string;
  /** Chỉ có khi người dùng dán link chỉnh sửa. */
  key: string | null;
}

/** Nhận ID hoặc link bộ đề (link xem hoặc link chỉnh sửa). */
export function parseSetReference(input: string): SetReference | null {
  const text = input.trim();
  if (!text) return null;
  const link = text.match(/\/bo-de\/([^/?#\s]+)/);
  if (link?.[1]) {
    const id = normalizeSetId(link[1]);
    if (!id) return null;
    const key = text.match(/[?&]key=([0-9a-fA-F]{32})(?![0-9a-fA-F])/)?.[1]?.toLowerCase() ?? null;
    return { id, key };
  }
  const id = normalizeSetId(text);
  return id ? { id, key: null } : null;
}

export function viewLink(origin: string, id: string): string {
  return `${origin}/bo-de/${id}`;
}

export function editLink(origin: string, id: string, key: string): string {
  return `${origin}/bo-de/${id}?key=${key}`;
}
