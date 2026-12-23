import type { Question } from "./types";

export type AnswerStatus = "correct" | "wrong" | "unanswered" | "ungraded";

export interface GradeResult {
  total: number;
  /** Số câu có đáp án để chấm. */
  gradable: number;
  correct: number;
  wrong: number;
  unanswered: number;
  /** Điểm thang 10, làm tròn 2 chữ số. Câu chưa có đáp án không tính vào điểm. */
  score: number;
  statuses: Record<string, AnswerStatus>;
}

/** Kết quả của một câu với lựa chọn hiện tại; dùng chung cho Ôn tập và chấm điểm. */
export function checkAnswer(
  question: Pick<Question, "answer">,
  chosen: string | undefined,
): AnswerStatus {
  if (!question.answer) return "ungraded";
  if (!chosen) return "unanswered";
  return chosen === question.answer ? "correct" : "wrong";
}

export function gradeQuiz(questions: Question[], responses: Record<string, string>): GradeResult {
  const statuses: Record<string, AnswerStatus> = {};
  let gradable = 0;
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;

  for (const question of questions) {
    const status = checkAnswer(question, responses[question.id]);
    statuses[question.id] = status;
    if (status === "ungraded") continue;
    gradable += 1;
    if (status === "unanswered") unanswered += 1;
    else if (status === "correct") correct += 1;
    else wrong += 1;
  }

  const score = gradable === 0 ? 0 : Math.round((correct / gradable) * 1000) / 100;
  return { total: questions.length, gradable, correct, wrong, unanswered, score, statuses };
}
