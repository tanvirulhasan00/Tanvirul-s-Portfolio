import { useEffect, useState } from "react";
import { Link } from "react-router";
import { firestoreService } from "~/lib/firestore";
import { FileUploadField } from "~/components/admin/FileUploadField";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import { toast } from "~/components/ui/toast";
import type { Project } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Projects — Portfolio Admin" }];
}

export async function clientLoader() {
  try {
    const projects = await firestoreService.projects.listAll();
    return { projects, error: null as string | null };
  } catch (err) {
    return {
      projects: [] as Project[],
      error: err instanceof Error ? err.message : "Failed to load projects.",
    };
  }
}
clientLoader.hydrate = true as const;

const inputCls =
  "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";

const emptyForm = {
  title: "",
  slug: "",
  shortDescription: "",
  description: "",
  coverImageUrl: "",
  images: "",
  technologies: "",
  liveUrl: "",
  repoUrl: "",
  featured: false,
  isPublished: true,
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default function AdminProjectsPage({
  loaderData,
}: {
  loaderData?: { projects: Project[]; error: string | null };
}) {
  const [items, setItems] = useState<Project[]>(loaderData?.projects || []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loaderData?.projects) setItems(loaderData.projects);
  }, [loaderData?.projects]);

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const splitCsv = (v: string) =>
    v
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

  const appendGalleryUrl = (url: string) => {
    if (!url) return;
    const existing = splitCsv(form.images);
    setForm((prev) => ({ ...prev, images: [...existing, url].join(", ") }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        slug: form.slug.trim() || slugify(form.title),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        coverImageUrl: form.coverImageUrl.trim(),
        images: splitCsv(form.images),
        technologies: splitCsv(form.technologies),
        liveUrl: form.liveUrl.trim(),
        repoUrl: form.repoUrl.trim(),
        featured: form.featured,
        isPublished: form.isPublished,
      };
      if (editingId) {
        await firestoreService.projects.update(editingId, payload);
        setItems((prev) => prev.map((x) => (x.id === editingId ? { ...x, ...payload } : x)));
        toast.add({ title: "Case file updated", type: "success" });
      } else {
        await firestoreService.projects.create({ ...payload, order: Date.now() });
        setItems(await firestoreService.projects.listAll());
        toast.add({
          title: payload.isPublished ? "Case file published" : "Case file saved as draft",
          type: "success",
        });
      }
      reset();
    } catch (err) {
      toast.add({
        title: "Could not save project",
        description: err instanceof Error ? err.message : "Please check your inputs.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (p: Project) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      slug: p.slug,
      shortDescription: p.shortDescription,
      description: p.description,
      coverImageUrl: p.coverImageUrl || "",
      images: (p.images || []).join(", "),
      technologies: (p.technologies || []).join(", "),
      liveUrl: p.liveUrl || "",
      repoUrl: p.repoUrl || "",
      featured: p.featured,
      isPublished: p.isPublished,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this case file?")) return;
    try {
      await firestoreService.projects.delete(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (editingId === id) reset();
      toast.add({ title: "Case file deleted", type: "info" });
    } catch {
      toast.add({ title: "Failed to delete project", type: "error" });
    }
  };

  const togglePublished = async (p: Project) => {
    const next = !p.isPublished;
    await firestoreService.projects.update(p.id, { isPublished: next });
    setItems((prev) => prev.map((x) => (x.id === p.id ? { ...x, isPublished: next } : x)));
    toast.add({ title: next ? "Case file published" : "Case file moved to draft", type: "success" });
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Case Files</h1>
        <p className="text-sm text-muted-foreground">
          Portfolio projects and QA test suites displayed on the home page and at /work/:slug.
        </p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form
        onSubmit={submit}
        className="rounded-lg border border-border bg-panel p-4 sm:p-6 space-y-4"
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="proj-title" className="text-xs font-semibold text-ink/80">
              Title
            </label>
            <input
              id="proj-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputCls}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="proj-slug" className="text-xs font-semibold text-ink/80">
              Slug (optional)
            </label>
            <input
              id="proj-slug"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className={`${inputCls} font-mono text-xs`}
              placeholder="auto-generated-from-title"
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="proj-short" className="text-xs font-semibold text-ink/80">
              Short summary
            </label>
            <input
              id="proj-short"
              value={form.shortDescription}
              onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
              className={inputCls}
              required
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="proj-desc" className="text-xs font-semibold text-ink/80">
              Case file body (Markdown)
            </label>
            <textarea
              id="proj-desc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={6}
              className={`${inputCls} font-mono text-xs`}
              placeholder="## Overview&#10;...&#10;&#10;## Test Approach&#10;- ...&#10;&#10;## Outcome&#10;..."
            />
          </div>

          <FileUploadField
            label="Cover image"
            value={form.coverImageUrl}
            onChange={(url) => setForm({ ...form, coverImageUrl: url })}
            folder="projects"
            accept="image/*"
            acceptedTypes={["image/*"]}
            preview="image"
          />

          <div className="space-y-2">
            <FileUploadField
              label="Upload gallery screenshot (appends URL)"
              value=""
              onChange={appendGalleryUrl}
              folder="projects"
              accept="image/*"
              acceptedTypes={["image/*"]}
              placeholder="Upload to append to gallery..."
              preview="none"
            />
            <input
              aria-label="Gallery image URLs"
              value={form.images}
              onChange={(e) => setForm({ ...form, images: e.target.value })}
              className={inputCls}
              placeholder="Comma-separated gallery image URLs"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="proj-live" className="text-xs font-semibold text-ink/80">
              Live / Artifact URL
            </label>
            <input
              id="proj-live"
              type="url"
              value={form.liveUrl}
              onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
              className={inputCls}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="proj-repo" className="text-xs font-semibold text-ink/80">
              Repository URL
            </label>
            <input
              id="proj-repo"
              type="url"
              value={form.repoUrl}
              onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
              className={inputCls}
              placeholder="https://github.com/..."
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="proj-tech" className="text-xs font-semibold text-ink/80">
              Technologies & tools (comma separated)
            </label>
            <input
              id="proj-tech"
              value={form.technologies}
              onChange={(e) => setForm({ ...form, technologies: e.target.value })}
              className={inputCls}
              placeholder="Playwright, Selenium, TestRail, TypeScript"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(e) => setForm({ ...form, featured: e.target.checked })}
              className="accent-[#0E7C66]"
            />
            Featured
          </label>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              className="accent-[#0E7C66]"
            />
            Published
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {saving ? "Saving..." : editingId ? "Update case file" : "Save case file"}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="min-h-11 rounded-md border border-border bg-panel px-4 py-2.5 text-sm font-medium text-ink hover:bg-muted"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Mobile card list (< md) */}
      <div className="md:hidden space-y-3">
        {items.length === 0 ? (
          <div className="rounded-lg border border-border bg-panel p-6 text-sm text-muted-foreground">
            No case files yet.
          </div>
        ) : (
          items.map((p) => (
            <article key={p.id} className="rounded-lg border border-border bg-panel p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <h2 className="font-medium text-ink text-sm leading-snug">
                    {p.title}
                    {p.featured && (
                      <span className="ml-2 rounded bg-pass/10 px-2 py-0.5 font-mono text-[10px] font-medium text-pass">
                        Featured
                      </span>
                    )}
                  </h2>
                  <Link
                    to={`/work/${p.slug}`}
                    target="_blank"
                    className="block font-mono text-xs text-muted-foreground hover:text-pass truncate"
                  >
                    /work/{p.slug}
                  </Link>
                </div>
                <span
                  className={`inline-flex shrink-0 rounded px-2 py-0.5 font-mono text-[11px] font-medium ${
                    p.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"
                  }`}
                >
                  {p.isPublished ? "Published" : "Draft"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70">
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => togglePublished(p)}
                  className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                >
                  {p.isPublished ? "Unpublish" : "Publish"}
                </button>
                <button
                  type="button"
                  onClick={() => remove(p.id)}
                  className="min-h-10 rounded-md border border-signal/30 bg-panel px-2.5 py-1.5 text-xs font-medium text-signal hover:bg-signal/10"
                >
                  Delete
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop table (md+) */}
      <div className="hidden md:block rounded-lg border border-border bg-panel overflow-x-auto">
        {items.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No case files yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-paper text-left text-muted-foreground">
                <th scope="col" className="p-4 font-semibold">Title</th>
                <th scope="col" className="p-4 font-semibold">Slug</th>
                <th scope="col" className="p-4 font-semibold">Status</th>
                <th scope="col" className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0">
                  <td className="p-4 font-medium text-ink">
                    {p.title}
                    {p.featured && (
                      <span className="ml-2 rounded bg-pass/10 px-2 py-0.5 font-mono text-[11px] font-medium text-pass">
                        Featured
                      </span>
                    )}
                  </td>
                  <td className="p-4 font-mono text-xs text-muted-foreground">
                    <Link to={`/work/${p.slug}`} target="_blank" className="hover:text-pass hover:underline">
                      /work/{p.slug}
                    </Link>
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-flex rounded px-2 py-0.5 font-mono text-xs font-medium ${
                        p.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"
                      }`}
                    >
                      {p.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePublished(p)}
                        className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                      >
                        {p.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(p.id)}
                        className="rounded-md border border-signal/30 bg-panel px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/10"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
