import type { ImportSource, QuizOption } from "./types";

export interface ParsedQuestion {
  number: string;
  text: string;
  options: QuizOption[];
  answer: string | null;
}

export interface ParseResult {
  questions: ParsedQuestion[];
  /** Đáp án tìm thấy trong nội dung nhưng không khớp câu nào. */
  unmatchedAnswers: string[];
}

const LETTERS = ["A", "B", "C", "D", "E"] as const;

const Q_PREFIXED = /^(?:câu(?:\s+hỏi)?|question)\s*(\d+(?:\.\d+)*)\s*[.:)\-–]?\s*(.*)$/iu;
const Q_BARE = /^(\d+(?:\.\d+)*)\s*[.:)](?:\s+(.*))?$/u;
const Q_DOTTED = /^(\d+(?:\.\d+)+)\s+(\S.*)$/u;
const OPTION = /^([A-Ea-e])\s*[.)](?:\s+(.*))?$/u;
const ANSWER_PREFIX =
  /^(?:(?:bảng\s+)?đáp\s*án(?:\s*đúng)?(?:\s+là)?|đ\/a|answer\s*key|answers?)\s*[:\-–]?\s*|^(?:đa|ans|key)\s*[:\-–]\s*/iu;
const ANSWER_LETTER_ONLY = /^([A-Ea-e])\s*[.)]?$/u;
const TRAILING_MARK = /\s*(?:✓|✔|\((?:đúng|đ)\))\s*$/iu;

const pairRegex = (flags: string) =>
  new RegExp(
    "(?:câu\\s*)?(\\d+(?:\\.\\d+)*)\\s*[:\\-–—=.)]?\\s*([A-E])(?![\\p{L}\\p{N}])",
    flags,
  );

/** "01.2" và "1.2" là cùng một câu. */
export function normalizeNumber(value: string): string {
  return value
    .trim()
    .split(".")
    .map((part) => (/^\d+$/.test(part) ? String(Number.parseInt(part, 10)) : part))
    .join(".");
}

function extractPairs(line: string, caseInsensitive: boolean) {
  const flags = caseInsensitive ? "giu" : "gu";
  const pairs: [string, string][] = [];
  for (const match of line.matchAll(pairRegex(flags))) {
    const number = match[1];
    const letter = match[2];
    if (number && letter) pairs.push([normalizeNumber(number), letter.toUpperCase()]);
  }
  const rest = line.replace(pairRegex(flags), "").replace(/[\s,;|]+/g, "");
  return { pairs, pure: pairs.length > 0 && rest === "" };
}

/** Đọc bảng đáp án dạng "1.1: B", "2-A", "3.C", mỗi dòng một hoặc nhiều câu. */
export function parseAnswerKey(text: string): Record<string, string> {
  const key: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    for (const [number, letter] of extractPairs(line, true).pairs) key[number] = letter;
  }
  return key;
}

export interface ApplyAnswersResult<T> {
  questions: T[];
  applied: number;
  unmatched: string[];
}

/**
 * Gán đáp án hàng loạt. Có số câu thì khớp theo số thứ tự gốc;
 * chỉ có chữ cái (vd "B A D C") thì gán lần lượt theo thứ tự câu.
 */
export function applyAnswers<T extends { number: string; answer: string | null }>(
  questions: T[],
  text: string,
): ApplyAnswersResult<T> {
  if (!/\d/.test(text)) {
    const letters = text.toUpperCase().match(/[A-E]/g) ?? [];
    const onlyLetters = text.replace(/[A-Ea-e\s,;.|\-–]+/g, "") === "";
    if (!onlyLetters) return { questions, applied: 0, unmatched: [] };
    let applied = 0;
    const next = questions.map((question, index) => {
      const letter = letters[index];
      if (!letter) return question;
      applied += 1;
      return { ...question, answer: letter };
    });
    return { questions: next, applied, unmatched: [] };
  }

  const key = parseAnswerKey(text);
  const used = new Set<string>();
  let applied = 0;
  const next = questions.map((question) => {
    const number = normalizeNumber(question.number);
    const letter = key[number];
    if (!letter) return question;
    used.add(number);
    applied += 1;
    return { ...question, answer: letter };
  });
  const unmatched = Object.keys(key).filter((number) => !used.has(number));
  return { questions: next, applied, unmatched };
}

interface Draft {
  number: string;
  text: string;
  options: { key: string; text: string; marked: boolean }[];
  inlineAnswer: string | null;
}

function splitInlineOptions(firstKey: string, text: string, lower: boolean, firstMarked: boolean) {
  const result: { key: string; text: string; marked: boolean }[] = [];
  let key = firstKey;
  let marked = firstMarked;
  let rest = text;
  for (;;) {
    const next = LETTERS[LETTERS.indexOf(key as (typeof LETTERS)[number]) + 1];
    if (!next) break;
    const match = new RegExp(`\\s(\\*?)${lower ? next.toLowerCase() : next}[.)]\\s+`, "u").exec(
      rest,
    );
    if (!match) break;
    result.push({ key, text: rest.slice(0, match.index), marked });
    rest = rest.slice(match.index + match[0].length);
    key = next;
    marked = match[1] === "*";
  }
  result.push({ key, text: rest, marked });
  return result;
}

/**
 * Tách văn bản thành câu hỏi, lựa chọn và đáp án.
 * Không sửa nội dung: ký hiệu, công thức và xuống dòng được giữ nguyên.
 */
export function parseQuestions(text: string): ParseResult {
  const drafts: Draft[] = [];
  const answerKey: Record<string, string> = {};
  let current: Draft | null = null;
  let keyMode = false;

  const start = (number: string, rest: string | undefined) => {
    current = { number, text: (rest ?? "").trim(), options: [], inlineAnswer: null };
    drafts.push(current);
  };

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\u00a0/g, " ").trim();
    if (!line) continue;
    const marked = line.startsWith("*");
    const body = marked ? line.slice(1).trimStart() : line;
    if (!body) continue;

    const prefix = ANSWER_PREFIX.exec(body);
    if (prefix) {
      const rest = body.slice(prefix[0].length).trim();
      const single = ANSWER_LETTER_ONLY.exec(rest);
      if (single?.[1]) {
        const active = current as Draft | null;
        if (active) active.inlineAnswer = single[1].toUpperCase();
        continue;
      }
      const { pairs, pure: onlyPairs } = extractPairs(rest, true);
      if (rest === "" || onlyPairs) {
        for (const [number, letter] of pairs) answerKey[number] = letter;
        keyMode = true;
        continue;
      }
    }

    const prefixed = Q_PREFIXED.exec(body);
    const bare = Q_BARE.exec(body) ?? Q_DOTTED.exec(body);

    if (keyMode) {
      const { pairs } = extractPairs(body, true);
      if (pairs.length > 0) {
        for (const [number, letter] of pairs) answerKey[number] = letter;
        continue;
      }
      if (!prefixed && !bare) continue;
      keyMode = false;
    }

    const pure = extractPairs(body, false);
    if (pure.pure) {
      for (const [number, letter] of pure.pairs) answerKey[number] = letter;
      continue;
    }

    if (prefixed?.[1]) {
      start(prefixed[1], prefixed[2]);
      continue;
    }

    const active = current as Draft | null;
    // Một dòng "2. ..." chỉ mở câu mới khi câu trước đã có lựa chọn,
    // để các ý đánh số trong đề bài không bị tách nhầm.
    if (bare?.[1] && (!active || active.options.length > 0)) {
      start(bare[1], bare[2]);
      continue;
    }

    if (!active) continue;

    const option = OPTION.exec(body);
    const letter = option?.[1];
    if (letter && LETTERS.indexOf(letter.toUpperCase() as (typeof LETTERS)[number]) === active.options.length) {
      const lower = letter !== letter.toUpperCase();
      active.options.push(
        ...splitInlineOptions(letter.toUpperCase(), option[2] ?? "", lower, marked),
      );
      continue;
    }

    const last = active.options.at(-1);
    if (last) last.text = last.text ? `${last.text}\n${body}` : body;
    else active.text = active.text ? `${active.text}\n${body}` : body;
  }

  const used = new Set<string>();
  const questions = drafts.map((draft): ParsedQuestion => {
    const options = draft.options.map((option) => {
      const trailing = TRAILING_MARK.test(option.text);
      return {
        key: option.key,
        text: (trailing ? option.text.replace(TRAILING_MARK, "") : option.text).trim(),
        marked: option.marked || trailing,
      };
    });
    const markedOptions = options.filter((option) => option.marked);
    const number = normalizeNumber(draft.number);
    const fromKey = answerKey[number];
    if (fromKey) used.add(number);
    const answer =
      draft.inlineAnswer ?? (markedOptions.length === 1 ? (markedOptions[0]?.key ?? null) : null) ?? fromKey ?? null;
    return {
      number: draft.number,
      text: draft.text.trim(),
      options: options.map(({ key, text: optionText }) => ({ key, text: optionText })),
      answer,
    };
  });

  return {
    questions,
    unmatchedAnswers: Object.keys(answerKey).filter((number) => !used.has(number)),
  };
}

const PDF_MATH = /[\^_√∑∫∏∞≤≥≠±×÷∂∆\uFFFD\uE000-\uF8FF]/u;

/** Câu cần người dùng kiểm tra lại vì có thể đọc chưa chính xác. */
export function needsReview(question: ParsedQuestion, source: ImportSource): boolean {
  if (question.options.length < 2 || !question.text) return true;
  const all = [question.text, ...question.options.map((option) => option.text)].join("\n");
  if (all.includes("\uFFFD") || all.includes("[hình")) return true;
  if (question.options.some((option) => !option.text)) return true;
  return source === "pdf" && PDF_MATH.test(all);
}
