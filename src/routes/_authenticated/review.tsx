import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FileSearch, FileUp, Loader2, Square, Copy, Download, X, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { takePendingReview, validateReviewFile, type DocumentReview, type ReviewEvent } from "@/lib/document-review";
import { saveFile } from "@/lib/save-file";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/review")({
  head: () => ({ meta: [
    { title: "مراجعة المستند بالذكاء الاصطناعي — وقِّع" },
    { name: "description", content: "استخراج نصوص الصور وملفات PDF والتفاصيل المهمة لمراجعتها في وقِّع." },
    { property: "og:title", content: "مراجعة المستند بالذكاء الاصطناعي — وقِّع" },
    { property: "og:description", content: "راجع النص والأسماء والتواريخ والمبالغ المستخرجة من مستندك." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: ReviewPage,
});

function ReviewPage() {
  const { user, loading } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thinking, setThinking] = useState("");
  const [result, setResult] = useState<DocumentReview | null>(null);
  const [text, setText] = useState("");
  const [receiving, setReceiving] = useState(false);

  const pick = (next: File) => {
    const invalid = validateReviewFile(next);
    if (invalid) { toast.error(invalid); return; }
    setFile(next); setResult(null); setText(""); setError(null); setConsent(false); setThinking("");
  };
  useEffect(() => { const pending = takePendingReview(); if (pending) pick(pending); return () => active.current?.abort(); }, []);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const analyze = async () => {
    if (!file || !consent || !user || active.current) return;
    const controller = new AbortController(); active.current = controller;
    setBusy(true); setError(null); setResult(null); setText(""); setThinking(""); setReceiving(false);
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("سجّل الدخول مجددًا");
      const form = new FormData(); form.set("file", file); form.set("consent", "true");
      const response = await fetch("/api/document-review", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` }, body: form, signal: controller.signal });
      if (!response.ok) { const body = await response.json(); throw new Error(body.message ?? "تعذّرت مراجعة المستند"); }
      if (!response.body) throw new Error("لم تصل نتيجة المراجعة");
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ""; let completed = false;
      const consume = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as ReviewEvent;
        if (event.type === "thinking") setThinking((old) => old + event.text);
        if (event.type === "text") setReceiving(true);
        if (event.type === "error") throw new Error(event.message);
        if (event.type === "result") { completed = true; setResult(event.result); setText(event.result.text); }
      };
      while (true) {
        const chunk = await reader.read();
        buffer += decoder.decode(chunk.value, { stream: !chunk.done });
        const lines = buffer.split("\n"); buffer = lines.pop() ?? ""; lines.forEach(consume);
        if (chunk.done) break;
      }
      consume(buffer);
      if (!completed) throw new Error("انقطع الاتصال قبل اكتمال المراجعة");
    } catch (err) {
      if (controller.signal.aborted) setError("تم إيقاف المراجعة");
      else setError(err instanceof Error ? err.message : "تعذّرت مراجعة المستند");
    } finally { active.current = null; setBusy(false); }
  };
  const copyText = async () => { try { await navigator.clipboard.writeText(text); toast.success("تم نسخ النص"); } catch { toast.error("تعذّر نسخ النص"); } };
  const download = async () => {
    if (!result || !file) return;
    const details = result.details.map((d) => `${d.label}: ${d.value}\n${d.evidence}${d.page ? ` (صفحة ${d.page})` : ""}`).join("\n\n");
    try { await saveFile(new Blob([`${result.title ?? ""}\n${result.summary}\n\n${details}\n\n${text}\n\n${result.warnings.join("\n")}`], { type: "text/plain;charset=utf-8" }), `${file.name}-مراجعة.txt`); }
    catch { toast.error("تعذّر حفظ المراجعة"); }
  };
  return <div className="space-y-5">
    <header className="flex items-start justify-between gap-3">
      <div><h1 className="font-display text-2xl font-semibold">مراجعة المستند</h1><p className="mt-1 text-sm text-muted-foreground">النص والتفاصيل المهمة · ذكاء اصطناعي</p></div>
      <FileSearch className="mt-1 size-7 shrink-0 text-primary" />
    </header>
    <input ref={input} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const next = e.target.files?.[0]; if (next) pick(next); e.target.value = ""; }} />
    {!file ? <div className="space-y-3 border-y border-border py-8 text-center">
      <FileUp className="mx-auto mb-4 size-10 text-primary" />
      <Button size="lg" onClick={() => input.current?.click()}>اختيار PDF أو صورة</Button>
      <p className="text-xs text-muted-foreground">PDF · JPG · PNG · WebP — حتى 20 MB</p>
      <Button asChild variant="ghost"><Link to="/scan"><ScanLine />مسح صفحة بالكاميرا</Link></Button>
    </div> : <section className="space-y-3">
      <div className="flex items-center justify-between gap-2"><div className="min-w-0"><p className="break-all text-sm font-medium">{file.name}</p><p className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(2)} MB</p></div>
        <Button size="icon" variant="ghost" title="إزالة المستند" aria-label="إزالة المستند" disabled={busy} onClick={() => { setFile(null); setResult(null); setText(""); setError(null); }}><X /></Button>
      </div>
      {preview && (file.type === "application/pdf" ? <object data={preview} type="application/pdf" className="h-64 w-full border border-border"><p className="p-3 text-sm text-muted-foreground">ملف PDF جاهز للمراجعة</p></object> : <img src={preview} alt="الصفحة المختارة للمراجعة" className="max-h-80 w-full object-contain" />)}
      <label className="flex items-start gap-3 border-y border-border py-4 text-sm leading-relaxed"><Checkbox checked={consent} disabled={busy} onCheckedChange={(v) => setConsent(v === true)} aria-label="الموافقة على إرسال المستند" /><span>أوافق على إرسال هذا المستند إلى Lovable AI لاستخراج النص والتفاصيل. التوقيع والمسح العاديان يظلان على جهازي.</span></label>
      {user ? <Button className="w-full" size="lg" disabled={!consent || busy} onClick={() => void analyze()}><FileSearch />استخراج النص والتفاصيل</Button> : <Button asChild className="w-full" disabled={loading}><Link to="/auth">تسجيل الدخول للمراجعة بالذكاء الاصطناعي</Link></Button>}
    </section>}
    {busy && <section aria-live="polite" className="space-y-3 border-y border-border py-4">
      <div className="flex items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" />{receiving ? "جارٍ استخراج النص والتفاصيل…" : "جارٍ قراءة المستند…"}</p><Button size="sm" variant="outline" onClick={() => active.current?.abort()}><Square />إيقاف</Button></div>
      {thinking && <details><summary className="text-xs text-muted-foreground">ملاحظات المعالجة</summary><p className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap text-xs text-muted-foreground">{thinking}</p></details>}
    </section>}
    {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
      <p className="min-w-0 flex-1 break-words">{error}</p>
      {file && consent && user && <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void analyze()}>إعادة المحاولة</Button>}
    </div>}
    {result && <section className="space-y-4">
      <div><p className="text-xs text-primary">{result.documentType ?? "مستند"}</p><h2 className="mt-1 break-words font-display text-lg font-semibold">{result.title ?? file?.name}</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{result.summary}</p></div>
      <p className="text-xs text-muted-foreground">نتائج آلية قد تحتوي أخطاء. راجع النص والقيم مع المستند الأصلي قبل الاعتماد عليها.</p>
      <Tabs defaultValue="details"><TabsList className="w-full"><TabsTrigger value="details" className="flex-1">التفاصيل المهمة</TabsTrigger><TabsTrigger value="text" className="flex-1">النص المستخرج</TabsTrigger></TabsList>
        <TabsContent value="details"><dl className="divide-y divide-border">{result.details.map((d, i) => <div key={i} className="py-3"><dt className="text-xs text-muted-foreground">{d.label}{d.page ? ` · صفحة ${d.page}` : ""}</dt><dd className="mt-1 break-words text-sm font-medium" dir="auto">{d.value}</dd><dd className="mt-1 break-words text-xs text-muted-foreground" dir="auto">«{d.evidence}»</dd></div>)}</dl>{!result.details.length && <p className="py-4 text-sm text-muted-foreground">لم تُحدَّد تفاصيل مؤكدة</p>}</TabsContent>
        <TabsContent value="text" className="space-y-2"><Textarea aria-label="النص المستخرج" dir="auto" value={text} onChange={(e) => setText(e.target.value)} className="min-h-72 leading-relaxed" /><Button variant="outline" size="sm" onClick={() => void copyText()} disabled={!text}><Copy />نسخ النص</Button></TabsContent>
      </Tabs>
      {result.warnings.length > 0 && <div className="border-s-2 border-primary ps-3"><h3 className="text-sm font-medium">يحتاج مراجعتك</h3><ul className="mt-2 list-inside list-disc space-y-1 text-xs text-muted-foreground">{result.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
      <Button variant="outline" className="w-full" onClick={() => void download()}><Download />حفظ المراجعة كنص</Button>
    </section>}
  </div>;
}