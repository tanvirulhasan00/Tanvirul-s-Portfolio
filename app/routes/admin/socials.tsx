import { useEffect, useState } from "react";
import { firestoreService } from "~/lib/firestore";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import type { Social } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Socials — Admin Panel" }];
}

export async function clientLoader() {
  try {
    const socials = await firestoreService.socials.listAll();
    return { socials, error: null as string | null };
  } catch (err) {
    return {
      socials: [] as Social[],
      error: err instanceof Error ? err.message : "Failed to load socials.",
    };
  }
}
clientLoader.hydrate = true as const;

const inputCls = "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
const emptyForm = { platform: "", label: "", url: "", icon: "", isPublished: true };

export default function AdminSocialsPage({
  loaderData,
}: {
  loaderData?: { socials: Social[]; error: string | null };
}) {
  const [items, setItems] = useState<Social[]>(loaderData?.socials || []);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loaderData?.socials) setItems(loaderData.socials);
  }, [loaderData?.socials]);

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await firestoreService.socials.update(editingId, { ...form });
        setItems((prev) => prev.map((s) => (s.id === editingId ? { ...s, ...form } : s)));
      } else {
        await firestoreService.socials.create({ ...form, order: Date.now() });
        setItems(await firestoreService.socials.listAll());
      }
      reset();
    } catch {
      alert("Failed to save social link");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (s: Social) => {
    setEditingId(s.id);
    setForm({ platform: s.platform, label: s.label, url: s.url, icon: s.icon, isPublished: s.isPublished });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this social link?")) return;
    try {
      await firestoreService.socials.delete(id);
      setItems((prev) => prev.filter((s) => s.id !== id));
      if (editingId === id) reset();
    } catch {
      alert("Failed to delete");
    }
  };

  const togglePublished = async (s: Social) => {
    const next = !s.isPublished;
    await firestoreService.socials.update(s.id, { isPublished: next });
    setItems((prev) => prev.map((x) => (x.id === s.id ? { ...x, isPublished: next } : x)));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Socials</h1>
        <p className="text-sm text-ink/60">Social profiles shown in the hero and footer.</p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form onSubmit={submit} className="rounded-xl border border-border bg-panel p-4 sm:p-6 shadow-sm space-y-4 max-w-2xl">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Platform</label>
            <input value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })} className={inputCls} placeholder="GitHub / LinkedIn / X" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Label</label>
            <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className={inputCls} placeholder="Display label" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">URL</label>
            <input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className={inputCls} placeholder="https://..." required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink/80">Icon key</label>
            <input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} className={inputCls} placeholder="github / linkedin / twitter" />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink/80">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} className="accent-[#0E7C66]" />
            Published
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper shadow hover:bg-ink/90 disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Update Social" : "Add Social"}
          </button>
          {editingId && (
            <button type="button" onClick={reset} className="min-h-11 rounded-md border border-border bg-panel px-4 py-2.5 text-sm font-medium text-ink hover:bg-muted">
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3 max-w-3xl">
        {items.length === 0 ? (
          <p className="rounded-xl border border-border bg-panel p-6 text-sm text-muted-foreground">No social links yet. Add your first one above.</p>
        ) : (
          items.map((s) => (
            <article key={s.id} className="rounded-xl border border-border bg-panel p-4 space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm">{s.platform} · {s.label}</p>
                  <p className="text-xs text-muted-foreground truncate">{s.url}</p>
                </div>
                <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                  {s.isPublished ? "Published" : "Draft"}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70">
                <button type="button" onClick={() => startEdit(s)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                <button type="button" onClick={() => togglePublished(s)} className="min-h-10 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                  {s.isPublished ? "Unpublish" : "Publish"}
                </button>
                <button type="button" onClick={() => remove(s.id)} className="min-h-10 rounded-md border border-signal/30 bg-panel px-2.5 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block rounded-xl border border-border bg-panel shadow-sm overflow-x-auto max-w-3xl">
        {items.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No social links yet. Add your first one above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-paper text-left text-muted-foreground">
                <th className="p-4 font-semibold">Platform</th>
                <th className="p-4 font-semibold">Label</th>
                <th className="p-4 font-semibold">URL</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0">
                  <td className="p-4 font-medium text-ink">{s.platform}</td>
                  <td className="p-4 text-ink/80">{s.label}</td>
                  <td className="p-4 text-muted-foreground truncate max-w-[220px]">{s.url}</td>
                  <td className="p-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${s.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                      {s.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <button type="button" onClick={() => startEdit(s)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">Edit</button>
                      <button type="button" onClick={() => togglePublished(s)} className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted">
                        {s.isPublished ? "Unpublish" : "Publish"}
                      </button>
                      <button type="button" onClick={() => remove(s.id)} className="rounded-md border border-signal/30 bg-panel px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/10">Delete</button>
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
