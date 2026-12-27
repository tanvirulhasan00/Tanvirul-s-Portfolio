import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles, Loader2, Wand2, FileText, Eye, Undo2, ListTree, X } from "lucide-react";
import { firestoreService } from "~/lib/firestore";
import { getFirebaseAuth } from "~/lib/firebase/client";
import { FileUploadField } from "~/components/admin/FileUploadField";
import { adminPath } from "~/lib/admin-path";
import { normalizeImageUrl } from "~/lib/image-url";
import { toast } from "~/components/ui/toast";
import type { AIAssistResponse } from "~/types";

export function meta() {
  return [{ title: "New Blog Post — Portfolio Admin" }];
}

type BlogFormState = {
  title: string;
  slug: string;
  tags: string;
  excerpt: string;
  content: string;
  coverImageUrl: string;
  authorName: string;
  authorTitle: string;
  authorBio: string;
  authorAvatarUrl: string;
  seoTitle: string;
  seoDescription: string;
  isPublished: boolean;
};

export default function NewBlogPage() {
  const navigate = useNavigate();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiMeta, setAiMeta] = useState<string | null>(null);
  const [previousForm, setPreviousForm] = useState<BlogFormState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [aiTopic, setAiTopic] = useState("");
  const [aiOutline, setAiOutline] = useState("");
  const [aiTone, setAiTone] = useState<"professional" | "technical" | "conversational">("professional");
  const [aiLength, setAiLength] = useState<"short" | "medium" | "long">("medium");
  const [form, setForm] = useState<BlogFormState>({
    title: "",
    slug: "",
    tags: "QA, Testing",
    excerpt: "",
    content: "",
    coverImageUrl: "",
    authorName: "",
    authorTitle: "",
    authorBio: "",
    authorAvatarUrl: "",
    seoTitle: "",
    seoDescription: "",
    isPublished: false,
  });

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const handleTitleChange = (val: string) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: prev.slug === slugify(prev.title) || !prev.slug ? slugify(val) : prev.slug,
    }));
  };

  const callAI = async (payload: Record<string, unknown>, label: string): Promise<AIAssistResponse | null> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setAiBusy(label);

    try {
      const res = await fetch("/api/ai-assist", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `AI request failed (${res.status})`);
      const typed = data as AIAssistResponse;
      const totalTokens = typed.usage
        ? typed.usage.inputTokens + typed.usage.outputTokens
        : null;
      setAiMeta(
        [
          typed.model,
          typed.durationMs ? `${(typed.durationMs / 1000).toFixed(1)}s` : null,
          totalTokens ? `${totalTokens.toLocaleString()} tokens` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      );
      return typed;
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        toast.add({ title: "AI request cancelled", type: "info" });
        return null;
      }
      toast.add({
        title: "AI request failed",
        description: e instanceof Error ? e.message : "Could not reach Gemini API.",
        type: "error",
      });
      return null;
    } finally {
      setAiBusy(null);
      abortRef.current = null;
    }
  };

  const handleGenerateOutline = async () => {
    if (!aiTopic.trim()) {
      toast.add({ title: "Enter a topic first", type: "warning" });
      return;
    }
    const data = await callAI(
      { action: "outline", input: aiTopic, context: { topic: aiTopic, tone: aiTone } },
      "Generating outline..."
    );
    if (data?.output) {
      setAiOutline(data.output);
      toast.add({ title: "Outline ready", description: "Edit it if needed, then click Generate full post.", type: "success" });
    }
  };

  const handleGenerateDraft = async () => {
    if (!aiTopic.trim()) {
      toast.add({ title: "Enter a topic first", type: "warning" });
      return;
    }
    const data = await callAI(
      {
        action: "draft",
        input: aiTopic,
        context: { topic: aiTopic, outline: aiOutline, tone: aiTone, length: aiLength },
      },
      "Generating full post..."
    );
    if (!data) return;

    setPreviousForm(form);
    const s = data.structured;
    if (s) {
      const nextTitle = form.title || s.title || aiTopic;
      setForm((prev) => ({
        ...prev,
        title: nextTitle,
        slug: s.slug || slugify(nextTitle),
        excerpt: s.excerpt || prev.excerpt,
        tags: s.tags?.length ? s.tags.join(", ") : prev.tags,
        seoTitle: s.seoTitle || prev.seoTitle,
        seoDescription: s.seoDescription || prev.seoDescription,
        content: s.content || data.output,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        title: prev.title || aiTopic,
        slug: prev.slug || slugify(prev.title || aiTopic),
        content: data.output,
      }));
    }
    toast.add({
      title: "Full draft generated in 1 call",
      description: "Title, slug, tags, excerpt, SEO, and Markdown body are ready to review.",
      type: "success",
    });
  };

  const handleInlineEdit = async (action: "rewrite" | "grammar") => {
    const el = textareaRef.current;
    const hasSelection =
      el && !previewMode && el.selectionStart !== el.selectionEnd;
    const selectedText = hasSelection
      ? form.content.slice(el.selectionStart, el.selectionEnd)
      : "";
    const targetText = selectedText.trim() ? selectedText : form.content;

    if (!targetText.trim()) {
      toast.add({ title: "Add content first", type: "warning" });
      return;
    }

    const data = await callAI(
      { action, input: targetText, context: { tone: aiTone, topic: form.title } },
      hasSelection
        ? action === "grammar"
          ? "Fixing selection..."
          : "Rewriting selection..."
        : action === "grammar"
        ? "Fixing grammar..."
        : "Rewriting post..."
    );
    if (!data?.output) return;

    setPreviousForm(form);
    if (hasSelection && el) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      setForm((prev) => ({
        ...prev,
        content: prev.content.slice(0, start) + data.output + prev.content.slice(end),
      }));
      toast.add({ title: "Updated selected paragraph", type: "success" });
    } else {
      setForm((prev) => ({ ...prev, content: data.output }));
      toast.add({ title: "Updated article content", type: "success" });
    }
  };

  const handleGenerateSeo = async () => {
    const input = form.content || form.title;
    if (!input.trim()) {
      toast.add({ title: "Add content or title first", type: "warning" });
      return;
    }
    const data = await callAI(
      { action: "seo", input, context: { topic: form.title } },
      "Generating excerpt, tags & SEO..."
    );
    if (!data?.structured) return;
    setPreviousForm(form);
    const s = data.structured;
    setForm((prev) => ({
      ...prev,
      excerpt: s.excerpt || prev.excerpt,
      tags: s.tags?.length ? s.tags.join(", ") : prev.tags,
      seoTitle: s.seoTitle || prev.seoTitle,
      seoDescription: s.seoDescription || prev.seoDescription,
    }));
    toast.add({ title: "Excerpt, tags & SEO updated", type: "success" });
  };

  const handleUndo = () => {
    if (!previousForm) return;
    setForm(previousForm);
    setPreviousForm(null);
    toast.add({ title: "Reverted last AI edit", type: "info" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.slug.trim() || !form.content.trim()) {
      toast.add({ title: "Title, slug, and content are required", type: "warning" });
      return;
    }
    setIsSaving(true);
    try {
      const words = form.content.split(/\s+/).filter(Boolean).length;
      await firestoreService.blogPosts.create({
        title: form.title.trim(),
        slug: form.slug.trim(),
        excerpt: form.excerpt.trim() || form.content.slice(0, 160),
        content: form.content,
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        coverImageUrl: normalizeImageUrl(form.coverImageUrl),
        authorName: form.authorName.trim(),
        authorTitle: form.authorTitle.trim(),
        authorBio: form.authorBio.trim(),
        authorAvatarUrl: normalizeImageUrl(form.authorAvatarUrl),
        seoTitle: form.seoTitle.trim(),
        seoDescription: form.seoDescription.trim(),
        isPublished: form.isPublished,
        order: Date.now(),
        readTime: Math.max(1, Math.ceil(words / 200)),
        publishedAt: Date.now(),
        authorId: getFirebaseAuth().currentUser?.uid || "admin",
      });
      toast.add({
        title: form.isPublished ? "Post published" : "Draft saved",
        type: "success",
      });
      navigate(adminPath("blog"));
    } catch (err) {
      toast.add({
        title: "Failed to save post",
        description: err instanceof Error ? err.message : "Please check your inputs.",
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const inputCls =
    "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
  const wordCount = form.content.split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            New blog post
          </h1>
          <p className="text-sm text-muted-foreground">
            Generate a structured draft (title, tags, excerpt, SEO & body) in one fast Gemini call.
          </p>
        </div>
        <Link
          to={adminPath("blog")}
          className="text-sm text-muted-foreground hover:text-ink font-medium"
        >
          Back to posts
        </Link>
      </div>

      {/* AI Generator Panel */}
      <div className="rounded-lg border border-pass/30 bg-panel p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-5 w-5 text-pass" aria-hidden="true" />
          <h2 className="font-display font-semibold text-ink">AI Writing Assistant</h2>
          <span className="ml-auto font-mono text-[11px] text-pass bg-pass/10 px-2 py-0.5 rounded">
            Gemini Flash Lite
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="ai-topic" className="text-xs font-semibold text-ink/80">
              Topic / title idea
            </label>
            <input
              id="ai-topic"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="e.g. Designing flaky-free Playwright tests for checkout flows"
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ai-tone" className="text-xs font-semibold text-ink/80">
              Tone & length
            </label>
            <div className="flex gap-2">
              <select
                id="ai-tone"
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value as typeof aiTone)}
                className={inputCls}
              >
                <option value="professional">Professional</option>
                <option value="technical">Deep technical</option>
                <option value="conversational">Conversational</option>
              </select>
              <select
                aria-label="Draft length"
                value={aiLength}
                onChange={(e) => setAiLength(e.target.value as typeof aiLength)}
                className={inputCls}
              >
                <option value="short">Short (~750w)</option>
                <option value="medium">Medium (~1200w)</option>
                <option value="long">Long (~1900w)</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="ai-outline" className="text-xs font-semibold text-ink/80">
              Outline (optional — or click Outline first)
            </label>
            <textarea
              id="ai-outline"
              value={aiOutline}
              onChange={(e) => setAiOutline(e.target.value)}
              rows={3}
              placeholder="1. Problem statement&#10;2. Root causes&#10;3. Verification checklist"
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleGenerateDraft}
            disabled={!!aiBusy}
            className="inline-flex min-h-11 sm:min-h-10 items-center gap-2 rounded-md bg-pass px-5 py-2.5 text-sm font-semibold text-pass-foreground hover:bg-pass/90 disabled:opacity-60"
          >
            {aiBusy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Wand2 className="h-4 w-4" aria-hidden="true" />
            )}
            {aiBusy || "Generate full post"}
          </button>

          <button
            type="button"
            onClick={handleGenerateOutline}
            disabled={!!aiBusy}
            className="inline-flex min-h-11 sm:min-h-10 items-center gap-1.5 rounded-md border border-border bg-panel px-4 py-2.5 text-sm font-medium text-ink hover:bg-muted disabled:opacity-60"
          >
            <ListTree className="h-4 w-4" aria-hidden="true" />
            Outline first
          </button>

          {aiBusy && (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-1 rounded-md border border-signal/30 px-3 py-2 text-xs font-medium text-signal hover:bg-signal/5"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </button>
          )}

          {previousForm && !aiBusy && (
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-paper px-3 py-2 text-xs font-medium text-ink hover:bg-muted"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo AI edit
            </button>
          )}

          {aiMeta && (
            <span className="ml-auto font-mono text-[11px] text-muted-foreground">{aiMeta}</span>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-border bg-panel p-4 sm:p-6 space-y-5"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="post-title" className="text-xs font-semibold text-ink/80">
              Title
            </label>
            <input
              id="post-title"
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className={inputCls}
              placeholder="Blog post title"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="post-slug" className="text-xs font-semibold text-ink/80">
              Slug
            </label>
            <input
              id="post-slug"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className={`${inputCls} font-mono text-xs`}
              placeholder="url-slug"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="post-tags" className="text-xs font-semibold text-ink/80">
              Tags (comma separated)
            </label>
            <input
              id="post-tags"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              className={inputCls}
              placeholder="Playwright, CI, TypeScript"
            />
          </div>

          <FileUploadField
            label="Cover image"
            value={form.coverImageUrl}
            onChange={(url) => setForm({ ...form, coverImageUrl: url })}
            folder="blog"
            accept="image/*"
            acceptedTypes={["image/*"]}
            preview="image"
          />

          <div className="space-y-1.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <label htmlFor="post-excerpt" className="text-xs font-semibold text-ink/80">
                Excerpt
              </label>
              <button
                type="button"
                onClick={handleGenerateSeo}
                disabled={!!aiBusy}
                className="text-xs font-medium text-pass hover:underline flex items-center gap-1 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Auto-fill excerpt, tags & SEO
              </button>
            </div>
            <textarea
              id="post-excerpt"
              value={form.excerpt}
              onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
              rows={2}
              className={inputCls}
              placeholder="Short summary shown in listings (145-160 chars ideal)"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="post-content"
              className="text-xs font-semibold text-ink/80 flex items-center gap-1.5"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Content (Markdown — highlight a paragraph to edit just that selection)
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode(!previewMode)}
                className="inline-flex min-h-9 sm:min-h-8 items-center gap-1 rounded bg-paper border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {previewMode ? "Edit Markdown" : "Preview"}
              </button>
              <button
                type="button"
                onClick={() => handleInlineEdit("rewrite")}
                disabled={!!aiBusy}
                className="min-h-9 sm:min-h-8 rounded bg-paper border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted disabled:opacity-50"
              >
                Rewrite
              </button>
              <button
                type="button"
                onClick={() => handleInlineEdit("grammar")}
                disabled={!!aiBusy}
                className="min-h-9 sm:min-h-8 rounded bg-paper border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted disabled:opacity-50"
              >
                Fix grammar
              </button>
            </div>
          </div>

          {previewMode ? (
            <div className="min-h-[380px] rounded-md border border-border bg-panel p-4 sm:p-6">
              <div className="prose-report">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {form.content || "_Nothing written yet._"}
                </ReactMarkdown>
              </div>
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              id="post-content"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              rows={18}
              className={`${inputCls} font-mono text-[13px] leading-relaxed`}
              placeholder="## Introduction&#10;&#10;Write your article in Markdown..."
              required
            />
          )}

          <p className="font-mono text-[11px] text-muted-foreground">
            {wordCount} words · ~{Math.max(1, Math.ceil(wordCount / 200))} min read
          </p>
        </div>

        <details className="rounded-md border border-border bg-paper/50 p-4">
          <summary className="cursor-pointer flex items-center justify-between gap-2 text-xs font-semibold text-ink/80">
            <span>Author info (optional — leave empty to use your Profile automatically)</span>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                form.authorName.trim()
                  ? "bg-pass/10 text-pass"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {form.authorName.trim() ? `Manual: ${form.authorName.trim()}` : "Automatic (Profile)"}
            </span>
          </summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="post-author-name" className="text-xs font-semibold text-ink/80">
                Author name
              </label>
              <input
                id="post-author-name"
                value={form.authorName}
                onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                maxLength={120}
                className={inputCls}
                placeholder="Leave blank for automatic profile author"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="post-author-title" className="text-xs font-semibold text-ink/80">
                Author title / role
              </label>
              <input
                id="post-author-title"
                value={form.authorTitle}
                onChange={(e) => setForm({ ...form, authorTitle: e.target.value })}
                maxLength={160}
                className={inputCls}
                placeholder="e.g. Guest QA Architect"
              />
            </div>
            <div className="md:col-span-2">
              <FileUploadField
                label="Author avatar (optional)"
                value={form.authorAvatarUrl}
                onChange={(url) => setForm({ ...form, authorAvatarUrl: url })}
                folder="profile"
                accept="image/*"
                acceptedTypes={["image/*"]}
                preview="image"
              />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <label htmlFor="post-author-bio" className="text-xs font-semibold text-ink/80">
                Author bio (optional)
              </label>
              <textarea
                id="post-author-bio"
                value={form.authorBio}
                onChange={(e) => setForm({ ...form, authorBio: e.target.value })}
                rows={2}
                maxLength={1000}
                className={inputCls}
                placeholder="Short bio shown in the author card at the bottom of the post"
              />
            </div>
          </div>
        </details>

        <details className="rounded-md border border-border bg-paper/50 p-4">
          <summary className="cursor-pointer text-xs font-semibold text-ink/80">
            SEO metadata overrides (auto-filled by AI or edit manually)
          </summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="post-seo-title" className="text-xs font-semibold text-ink/80">
                SEO Title
              </label>
              <input
                id="post-seo-title"
                value={form.seoTitle}
                onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                maxLength={120}
                className={inputCls}
                placeholder="Defaults to post title"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="post-seo-desc" className="text-xs font-semibold text-ink/80">
                SEO Description
              </label>
              <input
                id="post-seo-desc"
                value={form.seoDescription}
                onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                maxLength={160}
                className={inputCls}
                placeholder="Defaults to excerpt"
              />
            </div>
          </div>
        </details>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              className="h-4 w-4 rounded border-border accent-[#0e7c66]"
            />
            Publish immediately
          </label>
          <button
            type="submit"
            disabled={isSaving || !!aiBusy}
            className="inline-flex min-h-11 items-center rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {isSaving ? "Saving..." : form.isPublished ? "Publish post" : "Save draft"}
          </button>
        </div>
      </form>
    </div>
  );
}
