import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Sparkles, Loader2, Eye, Undo2 } from "lucide-react";
import { firestoreService } from "~/lib/firestore";
import { FileUploadField } from "~/components/admin/FileUploadField";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import { adminPath } from "~/lib/admin-path";
import { normalizeImageUrl } from "~/lib/image-url";
import { toast } from "~/components/ui/toast";
import type { AIAssistResponse } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Edit Blog Post — Portfolio Admin" }];
}

export async function clientLoader({ params }: { params: { id: string } }) {
  try {
    const post = await firestoreService.blogPosts.get(params.id);
    return { post, error: null as string | null };
  } catch (err) {
    return {
      post: null,
      error: err instanceof Error ? err.message : "Failed to load post.",
    };
  }
}
clientLoader.hydrate = true as const;

type EditFormState = {
  title: string;
  slug: string;
  tags: string;
  excerpt: string;
  content: string;
  isPublished: boolean;
  coverImageUrl: string;
  authorName: string;
  authorTitle: string;
  authorBio: string;
  authorAvatarUrl: string;
  seoTitle: string;
  seoDescription: string;
};

export default function EditBlogPage({
  loaderData,
}: {
  loaderData?: { post: any; error: string | null };
}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const initial = loaderData?.post;
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  const [aiMeta, setAiMeta] = useState<string | null>(null);
  const [previousForm, setPreviousForm] = useState<EditFormState | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [form, setForm] = useState<EditFormState>({
    title: initial?.title || "",
    slug: initial?.slug || "",
    tags: Array.isArray(initial?.tags) ? initial.tags.join(", ") : "",
    excerpt: initial?.excerpt || "",
    content: initial?.content || "",
    isPublished: !!initial?.isPublished,
    coverImageUrl: initial?.coverImageUrl || "",
    authorName: initial?.authorName || "",
    authorTitle: initial?.authorTitle || "",
    authorBio: initial?.authorBio || "",
    authorAvatarUrl: initial?.authorAvatarUrl || "",
    seoTitle: initial?.seoTitle || "",
    seoDescription: initial?.seoDescription || "",
  });

  useEffect(() => {
    const p = loaderData?.post;
    if (!p) return;
    setForm({
      title: p.title || "",
      slug: p.slug || "",
      tags: Array.isArray(p.tags) ? p.tags.join(", ") : "",
      excerpt: p.excerpt || "",
      content: p.content || "",
      isPublished: !!p.isPublished,
      coverImageUrl: p.coverImageUrl || "",
      authorName: p.authorName || "",
      authorTitle: p.authorTitle || "",
      authorBio: p.authorBio || "",
      authorAvatarUrl: p.authorAvatarUrl || "",
      seoTitle: p.seoTitle || "",
      seoDescription: p.seoDescription || "",
    });
  }, [loaderData?.post]);

  const handleAI = async (action: "rewrite" | "grammar" | "seo") => {
    const el = textareaRef.current;
    const hasSelection =
      action !== "seo" && el && !previewMode && el.selectionStart !== el.selectionEnd;
    const selectedText = hasSelection
      ? form.content.slice(el.selectionStart, el.selectionEnd)
      : "";
    const input =
      action === "seo"
        ? form.content || form.title
        : selectedText.trim()
        ? selectedText
        : form.content;

    if (!input?.trim()) {
      toast.add({ title: "Add content first", type: "warning" });
      return;
    }

    setAiBusy(
      action === "seo"
        ? "Updating SEO & excerpt..."
        : hasSelection
        ? action === "grammar"
          ? "Fixing selection..."
          : "Rewriting selection..."
        : action === "grammar"
        ? "Fixing grammar..."
        : "Rewriting..."
    );

    try {
      const res = await fetch("/api/ai-assist", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          input,
          context: { topic: form.title },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as AIAssistResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || "AI assist failed");

      setPreviousForm(form);
      const totalTokens = data.usage ? data.usage.inputTokens + data.usage.outputTokens : null;
      setAiMeta(
        [
          data.model,
          data.durationMs ? `${(data.durationMs / 1000).toFixed(1)}s` : null,
          totalTokens ? `${totalTokens.toLocaleString()} tokens` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      );

      if (action === "seo" && data.structured) {
        const s = data.structured;
        setForm((p) => ({
          ...p,
          excerpt: s.excerpt || p.excerpt,
          tags: s.tags?.length ? s.tags.join(", ") : p.tags,
          seoTitle: s.seoTitle || p.seoTitle,
          seoDescription: s.seoDescription || p.seoDescription,
        }));
      } else if (hasSelection && el) {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        setForm((p) => ({
          ...p,
          content: p.content.slice(0, start) + data.output + p.content.slice(end),
        }));
      } else {
        setForm((p) => ({ ...p, content: data.output }));
      }
      toast.add({ title: "AI update applied", type: "success" });
    } catch (e) {
      toast.add({
        title: "AI assist failed",
        description: e instanceof Error ? e.message : "Request failed",
        type: "error",
      });
    } finally {
      setAiBusy(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setIsSaving(true);
    try {
      const words = form.content.split(/\s+/).filter(Boolean).length;
      await firestoreService.blogPosts.update(id, {
        title: form.title.trim(),
        slug: form.slug.trim(),
        tags: form.tags
          .split(",")
          .map((t: string) => t.trim())
          .filter(Boolean),
        excerpt: form.excerpt.trim(),
        content: form.content,
        isPublished: form.isPublished,
        coverImageUrl: normalizeImageUrl(form.coverImageUrl),
        authorName: form.authorName.trim(),
        authorTitle: form.authorTitle.trim(),
        authorBio: form.authorBio.trim(),
        authorAvatarUrl: normalizeImageUrl(form.authorAvatarUrl),
        seoTitle: form.seoTitle.trim(),
        seoDescription: form.seoDescription.trim(),
        readTime: Math.max(1, Math.ceil(words / 200)),
        publishedAt: initial?.publishedAt || Date.now(),
      });
      toast.add({ title: "Post updated", type: "success" });
      navigate(adminPath("blog"));
    } catch (err) {
      toast.add({
        title: "Failed to save post",
        description: err instanceof Error ? err.message : "Please try again.",
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (!initial && !form.title) {
    return (
      <div className="p-8 text-sm text-muted-foreground">
        Post not found.{" "}
        <Link to={adminPath("blog")} className="text-pass underline">
          Return to blog list
        </Link>
      </div>
    );
  }

  const inputCls =
    "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
  const wordCount = form.content.split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Edit post</h1>
          <p className="text-xs text-muted-foreground font-mono">
            ID: {id}
            {aiMeta ? ` · ${aiMeta}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {previousForm && !aiBusy && (
            <button
              type="button"
              onClick={() => {
                setForm(previousForm);
                setPreviousForm(null);
                toast.add({ title: "Reverted last AI edit", type: "info" });
              }}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Undo AI edit
            </button>
          )}
          <Link to={adminPath("blog")} className="text-sm text-muted-foreground hover:text-ink font-medium">
            Back to posts
          </Link>
        </div>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-border bg-panel p-4 sm:p-6 space-y-5"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="edit-title" className="text-xs font-semibold text-ink/80">
              Title
            </label>
            <input
              id="edit-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputCls}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-slug" className="text-xs font-semibold text-ink/80">
              Slug
            </label>
            <input
              id="edit-slug"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className={`${inputCls} font-mono text-xs`}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-tags" className="text-xs font-semibold text-ink/80">
              Tags (comma separated)
            </label>
            <input
              id="edit-tags"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              className={inputCls}
              placeholder="QA, Automation, CI"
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
            <div className="flex justify-between items-center">
              <label htmlFor="edit-excerpt" className="text-xs font-semibold text-ink/80">
                Excerpt
              </label>
              <button
                type="button"
                onClick={() => handleAI("seo")}
                disabled={!!aiBusy}
                className="text-xs text-pass font-medium flex items-center gap-1 hover:underline disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Auto-fill excerpt, tags & SEO
              </button>
            </div>
            <textarea
              id="edit-excerpt"
              value={form.excerpt}
              onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
              rows={2}
              className={inputCls}
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="edit-content" className="text-xs font-semibold text-ink/80">
              Content (Markdown — highlight text to edit just that selection)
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
                onClick={() => handleAI("rewrite")}
                disabled={!!aiBusy}
                className="min-h-9 sm:min-h-8 rounded bg-paper border border-border px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted disabled:opacity-50"
              >
                Rewrite
              </button>
              <button
                type="button"
                onClick={() => handleAI("grammar")}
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
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{form.content}</ReactMarkdown>
              </div>
            </div>
          ) : (
            <textarea
              ref={textareaRef}
              id="edit-content"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              rows={18}
              className={`${inputCls} font-mono text-[13px] leading-relaxed`}
              required
            />
          )}
          <p className="font-mono text-[11px] text-muted-foreground">
            {wordCount} words · ~{Math.max(1, Math.ceil(wordCount / 200))} min read
          </p>
        </div>

        <details
          open={Boolean(form.authorName.trim())}
          className="rounded-md border border-border bg-paper/50 p-4"
        >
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
              <label htmlFor="edit-author-name" className="text-xs font-semibold text-ink/80">
                Author name
              </label>
              <input
                id="edit-author-name"
                value={form.authorName}
                onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                maxLength={120}
                className={inputCls}
                placeholder="Leave blank for automatic profile author"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-author-title" className="text-xs font-semibold text-ink/80">
                Author title / role
              </label>
              <input
                id="edit-author-title"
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
              <label htmlFor="edit-author-bio" className="text-xs font-semibold text-ink/80">
                Author bio (optional)
              </label>
              <textarea
                id="edit-author-bio"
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
            SEO metadata overrides (optional)
          </summary>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="edit-seo-title" className="text-xs font-semibold text-ink/80">
                SEO Title
              </label>
              <input
                id="edit-seo-title"
                value={form.seoTitle}
                onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                maxLength={120}
                className={inputCls}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-seo-desc" className="text-xs font-semibold text-ink/80">
                SEO Description
              </label>
              <input
                id="edit-seo-desc"
                value={form.seoDescription}
                onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                maxLength={160}
                className={inputCls}
              />
            </div>
          </div>
        </details>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              className="h-4 w-4 accent-[#0e7c66]"
            />
            Published
          </label>
          <button
            type="submit"
            disabled={isSaving || !!aiBusy}
            className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {isSaving ? (
              "Saving..."
            ) : aiBusy ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                {aiBusy}
              </span>
            ) : (
              "Save changes"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
