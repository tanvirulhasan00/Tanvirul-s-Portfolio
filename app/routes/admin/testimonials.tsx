import { useEffect, useState } from "react";
import { firestoreService } from "~/lib/firestore";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import type { Testimonial } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Testimonials — Admin Panel" }];
}

export async function clientLoader() {
  try {
    const testimonials = await firestoreService.testimonials.listAll();
    return { testimonials, error: null as string | null };
  } catch (err) {
    return {
      testimonials: [] as Testimonial[],
      error: err instanceof Error ? err.message : "Failed to load testimonials.",
    };
  }
}
clientLoader.hydrate = true as const;

const inputCls = "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
const emptyForm = {
  name: "", role: "", company: "", avatarUrl: "", content: "",
  rating: 5 as Testimonial["rating"], isPublished: true,
};

export default function AdminTestimonialsPage({
  loaderData,
}: {
  loaderData?: { testimonials: Testimonial[]; error: string | null };
}) {
  const [items, setItems] = useState<Testimonial[]>(loaderData?.testimonials || []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loaderData?.testimonials) setItems(loaderData.testimonials);
  }, [loaderData?.testimonials]);

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        role: form.role,
        company: form.company,
        avatarUrl: form.avatarUrl || undefined,
        content: form.content,
        rating: form.rating,
        isPublished: form.isPublished,
      };
      if (editingId) {
        await firestoreService.testimonials.update(editingId, payload);
        setItems((prev) => prev.map((x) => (x.id === editingId ? { ...x, ...payload } : x)));
      } else {
        await firestoreService.testimonials.create({ ...payload, order: Date.now() });
        setItems(await firestoreService.testimonials.listAll());
      }
      reset();
    } catch {
      alert("Failed to save testimonial");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (t: Testimonial) => {
    setEditingId(t.id);
    setForm({
      name: t.name,
      role: t.role,
      company: t.company,
      avatarUrl: t.avatarUrl || "",
      content: t.content,
      rating: t.rating,
      isPublished: t.isPublished,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this testimonial?")) return;
    try {
      await firestoreService.testimonials.delete(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (editingId === id) reset();
    } catch {
      alert("Failed to delete");
    }
  };

  const togglePublished = async (t: Testimonial) => {
    const next = !t.isPublished;
    await firestoreService.testimonials.update(t.id, { isPublished: next });
    setItems((prev) => prev.map((x) => (x.id === t.id ? { ...x, isPublished: next } : x)));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Testimonials</h1>
        <p className="text-sm text-ink/60">Quotes shown in the testimonials section on the home page.</p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form onSubmit={submit} className="rounded-xl border border-border bg-panel p-4 sm:p-6 shadow-sm space-y-4 max-w-3xl">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Name</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Role</label>
            <input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className={inputCls} placeholder="Engineering Manager" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Company</label>
            <input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className={inputCls} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Avatar URL (optional)</label>
            <input value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} className={inputCls} placeholder="https://…" />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-semibold text-ink/80">Quote</label>
            <textarea value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} rows={3} className={inputCls} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Rating</label>
            <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) as Testimonial["rating"] })} className={inputCls}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm text-ink/80 pt-6">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} className="accent-[#0E7C66]" />
            Published
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper shadow hover:bg-ink/90 disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Update Testimonial" : "Add Testimonial"}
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
          <p className="rounded-xl border border-border bg-panel p-6 text-sm text-muted-foreground">No testimonials yet.</p>
        ) : (
          items.map((t) => (
            <article key={t.id} className="rounded-xl border border-border bg-panel p-4 space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm">{t.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.role}{t.company ? ` · ${t.company}` : ""} · {"★".repeat(t.rating)}{"☆".repeat(5 - t.rating)}
                  </p>
                </div>
                <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                  {t.isPublished ? "Published" : "Draft"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70">
                <button type="button" onClick={() => startEdit(t)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                <button type="button" onClick={() => togglePublished(t)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                  {t.isPublished ? "Unpublish" : "Publish"}
                </button>
                <button type="button" onClick={() => remove(t.id)} className="min-h-10 rounded-md border border-signal/30 bg-panel px-2.5 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-xl border border-border bg-panel shadow-sm overflow-x-auto max-w-4xl">
        {items.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No testimonials yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-paper text-left text-muted-foreground">
                <th className="p-4 font-semibold">Name</th>
                <th className="p-4 font-semibold">Role</th>
                <th className="p-4 font-semibold">Rating</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t.id} className="border-b border-border last:border-0">
                  <td className="p-4 font-medium text-ink">{t.name}</td>
                  <td className="p-4 text-ink/80">{t.role}{t.company ? ` · ${t.company}` : ""}</td>
                  <td className="p-4 text-warn">{"★".repeat(t.rating)}{"☆".repeat(5 - t.rating)}</td>
                  <td className="p-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${t.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                      {t.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => startEdit(t)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                      <button type="button" onClick={() => togglePublished(t)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                        {t.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button type="button" onClick={() => remove(t.id)} className="rounded-md border border-signal/30 bg-panel px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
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
