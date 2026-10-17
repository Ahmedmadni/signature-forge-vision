CREATE TABLE public.document_review_access_state (id text PRIMARY KEY, status integer NOT NULL, message text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.document_review_access_state TO service_role;
REVOKE ALL ON public.document_review_access_state FROM anon, authenticated;
ALTER TABLE public.document_review_access_state ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.document_review_access_state IS 'Server-only durable AI access blocks; contains no document content. Clear only after upstream access is restored.';