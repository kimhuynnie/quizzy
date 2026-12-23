import { describe, expect, it } from "vitest";

import { gradeQuiz } from "@/lib/quiz/grade";
import { applyAnswers, needsReview, parseAnswerKey, parseQuestions } from "@/lib/quiz/parser";
import type { Question } from "@/lib/quiz/types";

describe("tách câu hỏi", () => {
  it("giữ nguyên số thứ tự và tách đủ 4 lựa chọn", () => {
    const { questions } = parseQuestions(
      [
        "Câu 1.1: Mệnh đề nào tương đương với ¬(p ∧ q)?",
        "A. ¬p ∨ ¬q",
        "B. ¬p ∧ ¬q",
        "C. p → q",
        "D. p ↔ q",
        "1.2. Cho $A = \\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix}$. Tính det(A).",
        "A. -2    B. 2    C. 10    D. 0",
      ].join("\n"),
    );
    expect(questions.map((q) => q.number)).toEqual(["1.1", "1.2"]);
    expect(questions[0]?.text).toBe("Mệnh đề nào tương đương với ¬(p ∧ q)?");
    expect(questions[0]?.options.map((o) => o.text)).toEqual([
      "¬p ∨ ¬q",
      "¬p ∧ ¬q",
      "p → q",
      "p ↔ q",
    ]);
    expect(questions[1]?.text).toContain("\\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix}");
    expect(questions[1]?.options.map((o) => `${o.key}:${o.text}`)).toEqual([
      "A:-2",
      "B:2",
      "C:10",
      "D:0",
    ]);
  });

  it("giữ nguyên biểu thức nhiều dòng và các ý đánh số trong đề bài", () => {
    const { questions } = parseQuestions(
      [
        "Câu 3: Giải hệ phương trình:",
        "x + 2y = 5",
        "3x − y = 1",
        "Xét các phát biểu:",
        "1. Hệ có nghiệm duy nhất",
        "2. Hệ vô nghiệm",
        "A. Chỉ 1 đúng",
        "B. Chỉ 2 đúng",
        "Câu 4: ∀x ∃y: x < y là",
        "A. Đúng",
        "B. Sai",
      ].join("\n"),
    );
    expect(questions).toHaveLength(2);
    expect(questions[0]?.text).toBe(
      "Giải hệ phương trình:\nx + 2y = 5\n3x − y = 1\nXét các phát biểu:\n1. Hệ có nghiệm duy nhất\n2. Hệ vô nghiệm",
    );
    expect(questions[1]?.number).toBe("4");
  });

  it("tự nhận diện đáp án có sẵn trong nội dung", () => {
    const { questions } = parseQuestions(
      [
        "Câu 1: Một?",
        "A. a",
        "*B. b",
        "C. c",
        "D. d",
        "Câu 2: Hai?",
        "A. a",
        "B. b",
        "Đáp án: A",
        "Câu 3: Ba?",
        "A. a",
        "B. b",
        "C. c",
        "D. d",
        "ĐÁP ÁN",
        "3: D",
      ].join("\n"),
    );
    expect(questions.map((q) => q.answer)).toEqual(["B", "A", "D"]);
  });

  it("không đoán đáp án khi mọi lựa chọn đều được làm nổi bật", () => {
    const { questions } = parseQuestions("Câu 1: Hỏi?\n*A. a\n*B. b\n*C. c\n*D. d");
    expect(questions[0]?.answer).toBeNull();
    expect(questions[0]?.options).toHaveLength(4);
  });

  it("đánh dấu cần kiểm tra khi công thức từ PDF có thể bị đọc sai", () => {
    const [plain, math] = parseQuestions(
      "Câu 1: Thủ đô?\nA. Hà Nội\nB. Huế\nCâu 2: Tính x^2?\nA. 1\nB. 2",
    ).questions;
    expect(plain && needsReview(plain, "pdf")).toBe(false);
    expect(math && needsReview(math, "pdf")).toBe(true);
    expect(math && needsReview(math, "paste")).toBe(false);
  });
});

describe("nhập đáp án hàng loạt", () => {
  it("đọc định dạng 1.1: B", () => {
    expect(parseAnswerKey("1.1: B\n1.2: A\n1.3: D")).toEqual({ "1.1": "B", "1.2": "A", "1.3": "D" });
  });

  it("gán theo số thứ tự gốc và báo câu không khớp", () => {
    const questions = [
      { number: "1.1", answer: null },
      { number: "1.2", answer: "C" },
      { number: "1.3", answer: null },
    ];
    const result = applyAnswers(questions, "1.1: B\n1.2: A\n9.9: D");
    expect(result.questions.map((q) => q.answer)).toEqual(["B", "A", null]);
    expect(result.applied).toBe(2);
    expect(result.unmatched).toEqual(["9.9"]);
  });
});

describe("chấm điểm", () => {
  const question = (id: string, answer: string | null): Question => ({
    id,
    number: id,
    text: "?",
    options: [],
    answer,
    needsReview: false,
  });

  it("tính điểm thang 10 trên các câu có đáp án", () => {
    const result = gradeQuiz(
      [question("1", "A"), question("2", "B"), question("3", "C"), question("4", null)],
      { "1": "A", "2": "D", "4": "A" },
    );
    expect(result.correct).toBe(1);
    expect(result.wrong).toBe(1);
    expect(result.unanswered).toBe(1);
    expect(result.gradable).toBe(3);
    expect(result.score).toBe(3.33);
    expect(result.statuses).toEqual({ "1": "correct", "2": "wrong", "3": "unanswered", "4": "ungraded" });
  });
});
