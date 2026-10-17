import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/document-review")({
  server: { handlers: { POST: async ({ request }) => {
    const { handleDocumentReview } = await import("@/lib/ai/document-review.server");
    return handleDocumentReview(request);
  } } },
});