import { useState } from "react";
import { Link, useNavigate } from "react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles, Loader2, Wand2, FileText, Eye } from "lucide-react";
import { firestoreService } from "~/lib/firestore";
import { getFirebaseAuth } from "~/lib/firebase/client";
import { FileUploadField } from "~/components/admin/FileUploadField";
import { toast } from "~/components/ui/toast";

export function meta() {
  return [{ title: "New Blog Post — Portfolio Admin" }];
}

export default function NewBlogPage() {
  const navigate = useNavigate();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [aiTopic, setAiTopic] = useState("");
  const [aiOutline, setAiOutline] = useState("");
  const [aiTone, setAiTone] = useState("professional");
  const [aiLength, setAiLength] = useState("medium");
  const [form, setForm] = useState({
    title: "",
    slug: "",
    tags: "QA, Testing",
    excerpt: "",
    content: "",
    coverImageUrl: "",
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

  const handleGenerateDraft = async () => {
    if (!aiTopic.trim()) {
      toast.add({ title: "Enter a topic first", type: "warning" });
      return;
    }
    setIsGenerating(true);
    try {
      const res = await fetch("/api/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "draft",
          input: aiTopic,
          context: { topic: aiTopic, outline: aiOutline, tone: aiTone, length: aiLength },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI generation failed");
      const output = data.output as string;
      const lines = output.split("\n");
      const firstLine = lines[0]?.replace(/^#\s*/, "").trim();
      let content = output;
      let title = form.title || aiTopic;
      if (firstLine && firstLine.length > 5 && firstLine.length < 120 && !form.title) {
        title = firstLine;
        content = lines.slice(1).join("\n").trim();
      }
      setForm((prev) => ({
        ...prev,
        title,
        slug: slugify(title),
        content,
        excerpt: prev.excerpt || content.replace(/[#>*`]/g, "").slice(0, 155).trim(),
      }));
      toast.add({ title: "Draft generated", description: "Review and edit before publishing.", type: "success" });
    } catch (e) {
      toast.add({
        title: "AI generation failed",
        description: e instanceof Error ? e.message : "Could not generate draft.",
        type: "error",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRewrite = async (action: "rewrite" | "grammar" | "excerpt") => {
    const input = action === "excerpt" ? form.content || form.title : form.content;
    if (!input?.trim()) {
      toast.add({ title: "Add content first", type: "warning" });
      return;
    }
    setIsGenerating(true);
    try {
      const res = await fetch("/api/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          input,
          context: { existingContent: form.content, topic: form.title },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI action failed");
      if (action === "excerpt") {
        setForm((prev) => ({ ...prev, excerpt: data.output }));
      } else {
        setForm((prev) => ({ ...prev, content: data.output }));
      }
      toast.add({ title: "AI update applied", type: "success" });
    } catch (e) {
      toast.add({
        title: "AI assist failed",
        description: e instanceof Error ? e.message : "Request failed",
        type: "error",
      });
    } finally {
      setIsGenerating(false);
    }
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
        coverImageUrl: form.coverImageUrl.trim(),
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
      navigate("/admin/blog");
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
    "w-full rounded-md border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
  const wordCount = form.content.split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            New blog post
          </h1>
          <p className="text-sm text-muted-foreground">
            Write in Markdown or generate a starting draft with Claude AI.
          </p>
        </div>
        <Link
          to="/admin/blog"
          className="text-sm text-muted-foreground hover:text-ink font-medium"
        >
          Back to posts
        </Link>
      </div>

      {/* AI Generator Panel */}
      <div className="rounded-lg border border-pass/30 bg-panel p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-pass" aria-hidden="true" />
          <h2 className="font-display font-semibold text-ink">AI Writing Assistant</h2>
          <span className="ml-auto font-mono text-[11px] text-pass bg-pass/10 px-2 py-0.5 rounded">
            Claude API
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
                onChange={(e) => setAiTone(e.target.value)}
                className={inputCls}
              >
                <option value="professional">Professional</option>
                <option value="technical">Deep technical</option>
                <option value="conversational">Conversational</option>
              </select>
              <select
                aria-label="Draft length"
                value={aiLength}
                onChange={(e) => setAiLength(e.target.value)}
                className={inputCls}
              >
                <option value="short">Short (~800w)</option>
                <option value="medium">Medium (~1500w)</option>
                <option value="long">Long (~2500w)</option>
              </select>
            </div>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="ai-outline" className="text-xs font-semibold text-ink/80">
              Outline (optional)
            </label>
            <textarea
              id="ai-outline"
              value={aiOutline}
              onChange={(e) => setAiOutline(e.target.value)}
              rows={2}
              placeholder="1. Problem statement&#10;2. Root causes&#10;3. Verification checklist"
              className={inputCls}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={handleGenerateDraft}
          disabled={isGenerating}
          className="inline-flex items-center gap-2 rounded-md bg-pass px-5 py-2.5 text-sm font-semibold text-white hover:bg-pass/90 disabled:opacity-60"
        >
          {isGenerating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Wand2 className="h-4 w-4" aria-hidden="true" />
          )}
          {isGenerating ? "Generating draft..." : "Generate draft"}
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-border bg-panel p-6 space-y-5"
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
                onClick={() => handleRewrite("excerpt")}
                disabled={isGenerating}
                className="text-xs font-medium text-pass hover:underline flex items-center gap-1"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Generate excerpt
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
              Content (Markdown)
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPreviewMode(!previewMode)}
                className="inline-flex items-center gap-1 rounded bg-paper border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-muted"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {previewMode ? "Edit Markdown" : "Preview"}
              </button>
              <button
                type="button"
                onClick={() => handleRewrite("rewrite")}
                disabled={isGenerating}
                className="rounded bg-paper border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-muted disabled:opacity-50"
              >
                Rewrite
              </button>
              <button
                type="button"
                onClick={() => handleRewrite("grammar")}
                disabled={isGenerating}
                className="rounded bg-paper border border-border px-2.5 py-1 text-xs font-medium text-ink hover:bg-muted disabled:opacity-50"
              >
                Fix grammar
              </button>
            </div>
          </div>

          {previewMode ? (
            <div className="min-h-[380px] rounded-md border border-border bg-white p-6">
              <div className="prose-report">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {form.content || "_Nothing written yet._"}
                </ReactMarkdown>
              </div>
            </div>
          ) : (
            <textarea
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
          <summary className="cursor-pointer text-xs font-semibold text-ink/80">
            SEO metadata overrides (optional)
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

        <div className="flex items-center justify-between border-t border-border pt-5">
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
            disabled={isSaving}
            className="inline-flex items-center rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {isSaving ? "Saving..." : form.isPublished ? "Publish post" : "Save draft"}
          </button>
        </div>
      </form>
    </div>
  );
}
