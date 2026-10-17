import { describe, expect, it } from "vitest";
import { validateReviewFile, MAX_REVIEW_BYTES, setPendingReview, takePendingReview } from "./document-review";
describe("AI review upload policy", () => {
  it("accepts PDFs and scanned images", () => {
    for (const type of ["application/pdf", "image/jpeg", "image/png", "image/webp"]) expect(validateReviewFile({ type, size: 100 })).toBeNull();
  });
  it("rejects empty uploads", () => expect(validateReviewFile({ type: "application/pdf", size: 0 })).not.toBeNull());
  it("enforces a 20 MB limit", () => {
    expect(MAX_REVIEW_BYTES).toBe(20 * 1024 * 1024);
    expect(validateReviewFile({ type: "application/pdf", size: MAX_REVIEW_BYTES })).toBeNull();
    expect(validateReviewFile({ type: "application/pdf", size: MAX_REVIEW_BYTES + 1 })).not.toBeNull();
  });
  it("rejects non-document files", () => expect(validateReviewFile({ type: "text/html", size: 100 })).not.toBeNull());
  it("consumes a scanned document once", () => {
    const file = new File(["scan"], "scan.pdf", { type: "application/pdf" });
    setPendingReview(file); expect(takePendingReview()).toBe(file); expect(takePendingReview()).toBeNull();
  });
});