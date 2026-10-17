import { z } from "zod";

export const MAX_REVIEW_BYTES = 20 * 1024 * 1024;
export const REVIEW_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export function validateReviewFile(file: Pick<File, "type" | "size">): string | null {
  if (!REVIEW_MIME_TYPES.includes(file.type)) return "اختر PDF أو صورة JPG أو PNG أو WebP";
  if (file.size <= 0) return "الملف فارغ";
  if (file.size > MAX_REVIEW_BYTES) return "الحد الأقصى للمراجعة 20 MB";
  return null;
}
export const documentReviewSchema = z.object({
  documentType: z.string().nullable(),
  title: z.string().nullable(),
  summary: z.string(),
  text: z.string(),
  details: z.array(z.object({ label: z.string(), value: z.string(), evidence: z.string(), page: z.number().nullable() })),
  warnings: z.array(z.string()),
});
export type DocumentReview = z.infer<typeof documentReviewSchema>;
export type ReviewEvent = { type: "text" | "thinking"; text: string } | { type: "result"; result: DocumentReview } | { type: "error"; message: string };

let pendingReview: File | null = null;
export function setPendingReview(file: File) { pendingReview = file; }
export function takePendingReview() { const file = pendingReview; pendingReview = null; return file; }