import { z } from "zod";

const optionSchema = z.object({
  key: z.string().max(8),
  text: z.string().max(20_000),
});

export const questionSchema = z.object({
  id: z.string().min(1).max(100),
  number: z.string().max(40),
  text: z.string().max(50_000),
  options: z.array(optionSchema).max(12),
  answer: z.string().max(8).nullable(),
  needsReview: z.boolean(),
  explanation: z.string().max(50_000).optional(),
});

export const questionsSchema = z.array(questionSchema).max(3000);

export const setIdSchema = z.string().regex(/^[2-9A-HJ-NP-Z]{10}$/);
export const editKeySchema = z.string().regex(/^[0-9a-f]{32}$/);
export const subjectSchema = z.string().trim().min(1).max(200);
export const chapterSchema = z.string().trim().max(200);
