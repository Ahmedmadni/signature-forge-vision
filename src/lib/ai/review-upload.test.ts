import { describe, expect, it } from "vitest";
import { MAX_REVIEW_BYTES } from "../document-review";
import { MAX_REVIEW_MULTIPART_BYTES, readReviewForm, ReviewUploadTooLargeError } from "./review-upload.server";

const makeForm = (size = 16): FormData => {
  const form = new FormData();
  form.set("consent", "true");
  form.set("file", new File([new Uint8Array(size)], "synthetic.pdf", { type: "application/pdf" }));
  return form;
};

const makeRequest = (form: FormData, headers?: HeadersInit): Request =>
  new Request("https://example.invalid/api/document-review", { method: "POST", body: form, headers });

describe("server-side multipart review bound", () => {
  it("allows bounded normal multipart data including its consent field", async () => {
    expect(MAX_REVIEW_MULTIPART_BYTES).toBe(MAX_REVIEW_BYTES + 64 * 1024);
    const form = await readReviewForm(makeRequest(makeForm()));
    expect(form.get("consent")).toBe("true");
    expect((form.get("file") as File).name).toBe("synthetic.pdf");
    expect((form.get("file") as File).size).toBe(16);
  });

  it("rejects an oversized declared body before parsing it", async () => {
    await expect(readReviewForm(makeRequest(makeForm(), { "Content-Length": "1000" }), 400))
      .rejects.toBeInstanceOf(ReviewUploadTooLargeError);
  });

  it("bounds actual multipart bytes even when length is absent", async () => {
    const request = makeRequest(makeForm(512));
    expect(request.headers.get("content-length")).toBeNull();
    await expect(readReviewForm(request, 400)).rejects.toBeInstanceOf(ReviewUploadTooLargeError);
  });

  it("rejects non-multipart input", async () => {
    const request = new Request("https://example.invalid/api/document-review", {
      method: "POST", body: "sample",
    });
    await expect(readReviewForm(request)).rejects.toThrow("Expected a multipart");
  });
});
