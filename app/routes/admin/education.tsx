import { useEffect, useState } from "react";
import { firestoreService } from "~/lib/firestore";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import type { Education } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Education — Admin Panel" }];
}

export async function clientLoader() {
  try {
    const educations = await firestoreService.educations.listAll();
    return { educations, error: null as string | null };
  } catch (err) {
    return {
      educations: [] as Education[],
      error: err instanceof Error ? err.message : "Failed to load education.",
    };
  }
}
clientLoader.hydrate = true as const;

const inputCls = "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
const emptyForm = {
  institution: "", degree: "", field: "", location: "", startDate: "", endDate: "",
  current: false, description: "", isPublished: true,
};

export default function AdminEducationPage({
  loaderData,
}: {
  loaderData?: { educations: Education[]; error: string | null };
}) {
  const [items, setItems] = useState<Education[]>(loaderData?.educations || []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loaderData?.educations) setItems(loaderData.educations);
  }, [loaderData?.educations]);

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        institution: form.institution,
        degree: form.degree,
        field: form.field,
        location: form.location,
        startDate: form.startDate,
        endDate: form.current ? undefined : (form.endDate || undefined),
        current: form.current,
        description: form.description || undefined,
        isPublished: form.isPublished,
      };
      if (editingId) {
        await firestoreService.educations.update(editingId, payload);
        setItems((prev) => prev.map((x) => (x.id === editingId ? { ...x, ...payload } : x)));
      } else {
        await firestoreService.educations.create({ ...payload, order: Date.now() });
        setItems(await firestoreService.educations.listAll());
      }
      reset();
    } catch {
      alert("Failed to save education");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (edu: Education) => {
    setEditingId(edu.id);
    setForm({
      institution: edu.institution,
      degree: edu.degree,
      field: edu.field,
      location: edu.location,
      startDate: edu.startDate,
      endDate: edu.endDate || "",
      current: edu.current,
      description: edu.description || "",
      isPublished: edu.isPublished,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this education entry?")) return;
    try {
      await firestoreService.educations.delete(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (editingId === id) reset();
    } catch {
      alert("Failed to delete");
    }
  };

  const togglePublished = async (edu: Education) => {
    const next = !edu.isPublished;
    await firestoreService.educations.update(edu.id, { isPublished: next });
    setItems((prev) => prev.map((x) => (x.id === edu.id ? { ...x, isPublished: next } : x)));
  };

  const period = (edu: Education) => `${edu.startDate} — ${edu.current ? "Present" : edu.endDate || "?"}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Education</h1>
        <p className="text-sm text-ink/60">Degrees and certifications shown on the home page.</p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form onSubmit={submit} className="rounded-xl border border-border bg-panel p-4 sm:p-6 shadow-sm space-y-4 max-w-3xl">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Institution</label>
            <input value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} className={inputCls} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Degree</label>
            <input value={form.degree} onChange={(e) => setForm({ ...form, degree: e.target.value })} className={inputCls} placeholder="BSc / MSc / Bachelor" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Field of study</label>
            <input value={form.field} onChange={(e) => setForm({ ...form, field: e.target.value })} className={inputCls} placeholder="Computer Science" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Location</label>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink/80">Start</label>
              <input value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputCls} placeholder="2019" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink/80">End</label>
              <input value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputCls} placeholder="2023" disabled={form.current} />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Description (optional)</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input type="checkbox" checked={form.current} onChange={(e) => setForm({ ...form, current: e.target.checked })} className="accent-[#0E7C66]" />
            Currently studying
          </label>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} className="accent-[#0E7C66]" />
            Published
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper shadow hover:bg-ink/90 disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Update Education" : "Add Education"}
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
          <p className="rounded-xl border border-border bg-panel p-6 text-sm text-muted-foreground">No education entries yet.</p>
        ) : (
          items.map((edu) => (
            <article key={edu.id} className="rounded-xl border border-border bg-panel p-4 space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm">{edu.degree} in {edu.field}</p>
                  <p className="text-xs text-muted-foreground">{edu.institution} · {period(edu)}</p>
                </div>
                <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${edu.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                  {edu.isPublished ? "Published" : "Draft"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70">
                <button type="button" onClick={() => startEdit(edu)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                <button type="button" onClick={() => togglePublished(edu)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                  {edu.isPublished ? "Unpublish" : "Publish"}
                </button>
                <button type="button" onClick={() => remove(edu.id)} className="min-h-10 rounded-md border border-signal/30 bg-panel px-2.5 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-xl border border-border bg-panel shadow-sm overflow-x-auto max-w-4xl">
        {items.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No education entries yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-paper text-left text-muted-foreground">
                <th className="p-4 font-semibold">Degree</th>
                <th className="p-4 font-semibold">Institution</th>
                <th className="p-4 font-semibold">Period</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((edu) => (
                <tr key={edu.id} className="border-b border-border last:border-0">
                  <td className="p-4 font-medium text-ink">{edu.degree} in {edu.field}</td>
                  <td className="p-4 text-ink/80">{edu.institution}</td>
                  <td className="p-4 text-muted-foreground">{period(edu)}</td>
                  <td className="p-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${edu.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                      {edu.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => startEdit(edu)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                      <button type="button" onClick={() => togglePublished(edu)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                        {edu.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button type="button" onClick={() => remove(edu.id)} className="rounded-md border border-signal/30 bg-panel px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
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
