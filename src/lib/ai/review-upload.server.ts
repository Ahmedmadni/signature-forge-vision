import { MAX_REVIEW_BYTES } from "../document-review";

// The selected file may be 20 MiB. Bound the whole HTTP body separately before
// multipart parsing, allowing 64 KiB for the consent field/boundaries/headers.
export const MAX_REVIEW_MULTIPART_BYTES = MAX_REVIEW_BYTES + 64 * 1024;

export class ReviewUploadTooLargeError extends Error {
  constructor() {
    super("الحد الأقصى للمراجعة 20 MB");
    this.name = "ReviewUploadTooLargeError";
  }
}

/** Bound bytes before invoking the platform multipart parser, even without Content-Length. */
export async function readReviewForm(
  request: Request,
  limit = MAX_REVIEW_MULTIPART_BYTES,
): Promise<FormData> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data(?:\s*;|$)/i.test(contentType) || !request.body) {
    throw new Error("Expected a multipart document submission");
  }

  const declared = request.headers.get("content-length");
  if (declared !== null && Number(declared) > limit) {
    void request.body.cancel().catch(() => undefined);
    throw new ReviewUploadTooLargeError();
  }

  const reader = request.body.getReader();
  const parts: ArrayBuffer[] = [];
  let received = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value.byteLength > limit - received) {
        void reader.cancel().catch(() => undefined);
        throw new ReviewUploadTooLargeError();
      }
      received += value.byteLength;
      // Own the bounded bytes rather than retaining a view into a larger buffer.
      parts.push(new Uint8Array(value).buffer);
    }
  } finally {
    reader.releaseLock();
  }
  const payload = new Blob(parts, { type: contentType });
  return new Response(payload, { headers: { "Content-Type": contentType } }).formData();
}
