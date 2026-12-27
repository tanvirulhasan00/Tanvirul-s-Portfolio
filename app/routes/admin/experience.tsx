import { useEffect, useState } from "react";
import { firestoreService } from "~/lib/firestore";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import type { Experience } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Experience — Admin Panel" }];
}

export async function clientLoader() {
  try {
    const experiences = await firestoreService.experiences.listAll();
    return { experiences, error: null as string | null };
  } catch (err) {
    return {
      experiences: [] as Experience[],
      error: err instanceof Error ? err.message : "Failed to load experience.",
    };
  }
}
clientLoader.hydrate = true as const;

const inputCls = "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
const emptyForm = {
  company: "", role: "", location: "", startDate: "", endDate: "", current: false,
  description: "", highlights: "", technologies: "", isPublished: true,
};

export default function AdminExperiencePage({
  loaderData,
}: {
  loaderData?: { experiences: Experience[]; error: string | null };
}) {
  const [items, setItems] = useState<Experience[]>(loaderData?.experiences || []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loaderData?.experiences) setItems(loaderData.experiences);
  }, [loaderData?.experiences]);

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const splitCsv = (v: string) => v.split(",").map((t) => t.trim()).filter(Boolean);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        company: form.company,
        role: form.role,
        location: form.location,
        startDate: form.startDate,
        endDate: form.current ? undefined : (form.endDate || undefined),
        current: form.current,
        description: form.description,
        highlights: splitCsv(form.highlights),
        technologies: splitCsv(form.technologies),
        isPublished: form.isPublished,
      };
      if (editingId) {
        await firestoreService.experiences.update(editingId, payload);
        setItems((prev) => prev.map((x) => (x.id === editingId ? { ...x, ...payload } : x)));
      } else {
        await firestoreService.experiences.create({ ...payload, order: Date.now() });
        setItems(await firestoreService.experiences.listAll());
      }
      reset();
    } catch {
      alert("Failed to save experience");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (exp: Experience) => {
    setEditingId(exp.id);
    setForm({
      company: exp.company,
      role: exp.role,
      location: exp.location,
      startDate: exp.startDate,
      endDate: exp.endDate || "",
      current: exp.current,
      description: exp.description,
      highlights: (exp.highlights || []).join(", "),
      technologies: (exp.technologies || []).join(", "),
      isPublished: exp.isPublished,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this experience?")) return;
    try {
      await firestoreService.experiences.delete(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (editingId === id) reset();
    } catch {
      alert("Failed to delete");
    }
  };

  const togglePublished = async (exp: Experience) => {
    const next = !exp.isPublished;
    await firestoreService.experiences.update(exp.id, { isPublished: next });
    setItems((prev) => prev.map((x) => (x.id === exp.id ? { ...x, isPublished: next } : x)));
  };

  const period = (exp: Experience) => `${exp.startDate} — ${exp.current ? "Present" : exp.endDate || "?"}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Experience</h1>
        <p className="text-sm text-ink/60">Work history shown in the experience timeline.</p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form onSubmit={submit} className="rounded-xl border border-border bg-panel p-4 sm:p-6 shadow-sm space-y-4 max-w-3xl">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Role</label>
            <input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inputCls} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Company</label>
            <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className={inputCls} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink/80">Start</label>
              <input value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputCls} placeholder="Jan 2023" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink/80">End</label>
              <input value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputCls} placeholder="Dec 2024" disabled={form.current} />
            </div>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-ink/80">Description</label>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className={inputCls} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Highlights (comma separated)</label>
            <input value={form.highlights} onChange={(e) => setForm({ ...form, highlights: e.target.value })} className={inputCls} placeholder="Reduced regressions 40%, Led automation rollout" />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Technologies (comma separated)</label>
            <input value={form.technologies} onChange={(e) => setForm({ ...form, technologies: e.target.value })} className={inputCls} placeholder="Playwright, Selenium, Jira" />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input type="checkbox" checked={form.current} onChange={(e) => setForm({ ...form, current: e.target.checked })} className="accent-[#0E7C66]" />
            Current role
          </label>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} className="accent-[#0E7C66]" />
            Published
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper shadow hover:bg-ink/90 disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Update Experience" : "Add Experience"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className="min-h-11 rounded-md border border-border bg-panel px-4 py-2.5 text-sm font-medium text-ink hover:bg-muted">
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3 max-w-4xl">
        {items.length === 0 ? (
          <p className="rounded-xl border border-border bg-panel p-6 text-sm text-muted-foreground">No experience entries yet.</p>
        ) : (
          items.map((exp) => (
            <article key={exp.id} className="rounded-xl border border-border bg-panel p-4 space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm">{exp.role}</p>
                  <p className="text-xs text-muted-foreground">{exp.company} · {period(exp)}</p>
                </div>
                <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${exp.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                  {exp.isPublished ? "Published" : "Draft"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70">
                <button type="button" onClick={() => startEdit(exp)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                <button type="button" onClick={() => togglePublished(exp)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                  {exp.isPublished ? "Unpublish" : "Publish"}
                </button>
                <button type="button" onClick={() => remove(exp.id)} className="min-h-10 rounded-md border border-signal/30 bg-panel px-2.5 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-xl border border-border bg-panel shadow-sm overflow-x-auto max-w-4xl">
        {items.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No experience entries yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-paper text-left text-muted-foreground">
                <th className="p-4 font-semibold">Role</th>
                <th className="p-4 font-semibold">Company</th>
                <th className="p-4 font-semibold">Period</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((exp) => (
                <tr key={exp.id} className="border-b border-border last:border-0">
                  <td className="p-4 font-medium text-ink">{exp.role}</td>
                  <td className="p-4 text-ink/80">{exp.company}</td>
                  <td className="p-4 text-muted-foreground">{period(exp)}</td>
                  <td className="p-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${exp.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                      {exp.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => startEdit(exp)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                      <button type="button" onClick={() => togglePublished(exp)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                        {exp.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button type="button" onClick={() => remove(exp.id)} className="rounded-md border border-signal/30 bg-panel px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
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
