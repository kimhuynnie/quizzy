export interface QuizOption {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  /** Số thứ tự gốc của câu hỏi, giữ nguyên như trong đề (ví dụ "1.1"). */
  number: string;
  text: string;
  options: QuizOption[];
  answer: string | null;
  /** Nội dung có thể bị đọc sai, cần người dùng kiểm tra lại. */
  needsReview: boolean;
  /** Lời giải do người dùng nhập; không có thì bỏ trống, không tự tạo. */
  explanation?: string | undefined;
}

export interface QuizSet {
  id: string;
  subject: string;
  chapter: string;
  questions: Question[];
  createdAt: number;
  updatedAt: number;
}

/** Bộ đề như máy chủ trả về. */
export interface RemoteSet extends QuizSet {
  version: number;
}

/** Bộ đề trong danh sách của thiết bị này. */
export interface LocalSet extends QuizSet {
  /** Chuỗi: được sửa. null: chỉ xem. undefined: bộ đề cũ chưa đưa lên máy chủ. */
  editKey?: string | null;
  /** Phiên bản máy chủ gần nhất mà thiết bị này đã thấy. */
  version: number;
  /** Có thay đổi chưa lưu lên máy chủ. */
  dirty: boolean;
  /** ID cũ (trước khi lưu lên máy chủ) để link cũ vẫn mở được. */
  legacyId?: string;
}

export type ImportSource = "paste" | "pdf" | "docx";
