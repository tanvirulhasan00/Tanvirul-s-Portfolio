import { useEffect, useState } from "react";
import { firestoreService } from "~/lib/firestore";
import { FileUploadField } from "~/components/admin/FileUploadField";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import { toast } from "~/components/ui/toast";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Site Settings — Portfolio Admin" }];
}

export async function clientLoader() {
  try {
    const settings = await firestoreService.site.get();
    return { settings: settings || null, error: null as string | null };
  } catch (err) {
    return {
      settings: null,
      error: err instanceof Error ? err.message : "Failed to load site settings.",
    };
  }
}
clientLoader.hydrate = true as const;

export default function AdminSettingsPage({
  loaderData,
}: {
  loaderData?: { settings: any; error: string | null };
}) {
  const initial = loaderData?.settings || {};
  const [exists, setExists] = useState(!!initial?.id);
  const [form, setForm] = useState({
    siteName: initial.siteName || "Tanvirul Hasan",
    siteDescription: initial.siteDescription || "",
    metaTitle: initial.metaTitle || "Tanvirul Hasan — Software Quality Assurance Engineer",
    metaDescription: initial.metaDescription || "",
    ogImageUrl: initial.ogImageUrl || "",
    googleAnalyticsId: initial.googleAnalyticsId || "",
    maintenanceMode: !!initial.maintenanceMode,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const s = loaderData?.settings;
    if (!s) return;
    setExists(!!s.id);
    setForm({
      siteName: s.siteName || "Tanvirul Hasan",
      siteDescription: s.siteDescription || "",
      metaTitle: s.metaTitle || "Tanvirul Hasan — Software Quality Assurance Engineer",
      metaDescription: s.metaDescription || "",
      ogImageUrl: s.ogImageUrl || "",
      googleAnalyticsId: s.googleAnalyticsId || "",
      maintenanceMode: !!s.maintenanceMode,
    });
  }, [loaderData?.settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        siteName: form.siteName.trim(),
        siteDescription: form.siteDescription.trim(),
        metaTitle: form.metaTitle.trim(),
        metaDescription: form.metaDescription.trim(),
        ogImageUrl: form.ogImageUrl.trim(),
        googleAnalyticsId: form.googleAnalyticsId.trim(),
        maintenanceMode: form.maintenanceMode,
        isPublished: true,
        order: initial.order ?? 0,
      };
      if (exists) {
        await firestoreService.site.update(payload);
      } else {
        await firestoreService.site.set(payload);
        setExists(true);
      }
      toast.add({ title: "Site settings saved", type: "success" });
    } catch (err) {
      toast.add({
        title: "Failed to save settings",
        description: err instanceof Error ? err.message : "Please try again.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded-md border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Site Settings</h1>
        <p className="text-sm text-muted-foreground">
          SEO metadata, social preview image, and maintenance mode for the public portfolio.
        </p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-border bg-panel p-6 space-y-5"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="site-name" className="text-xs font-semibold text-ink/80">
              Site name
            </label>
            <input
              id="site-name"
              value={form.siteName}
              onChange={(e) => setForm({ ...form, siteName: e.target.value })}
              className={inputCls}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="meta-title" className="text-xs font-semibold text-ink/80">
              SEO meta title
            </label>
            <input
              id="meta-title"
              value={form.metaTitle}
              onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="site-desc" className="text-xs font-semibold text-ink/80">
              Site description
            </label>
            <textarea
              id="site-desc"
              value={form.siteDescription}
              onChange={(e) => setForm({ ...form, siteDescription: e.target.value })}
              rows={2}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="meta-desc" className="text-xs font-semibold text-ink/80">
              SEO meta description
            </label>
            <textarea
              id="meta-desc"
              value={form.metaDescription}
              onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
              rows={3}
              className={inputCls}
            />
          </div>
          <FileUploadField
            label="Social preview (OG) image"
            value={form.ogImageUrl}
            onChange={(url) => setForm({ ...form, ogImageUrl: url })}
            folder="public"
            accept="image/*"
            acceptedTypes={["image/*"]}
            preview="image"
          />
          <div className="space-y-1.5">
            <label htmlFor="ga-id" className="text-xs font-semibold text-ink/80">
              Google Analytics measurement ID
            </label>
            <input
              id="ga-id"
              value={form.googleAnalyticsId}
              onChange={(e) => setForm({ ...form, googleAnalyticsId: e.target.value })}
              className={`${inputCls} font-mono text-xs`}
              placeholder="G-XXXXXXXXXX"
            />
          </div>

          <div className="md:col-span-2 rounded-md border border-warn/30 bg-warn/8 p-4">
            <label className="flex items-start gap-3 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={form.maintenanceMode}
                onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })}
                className="mt-1 accent-[#D97706]"
              />
              <span>
                <span className="font-semibold block">Enable maintenance mode</span>
                <span className="text-xs text-muted-foreground">
                  Shows a maintenance notice on public routes while keeping the admin panel accessible.
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-border bg-panel p-5">
        <h2 className="font-display font-semibold text-ink text-sm">Admin allowlist</h2>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
          Admin accounts are controlled by the Firestore <code className="bg-paper px-1 py-0.5 rounded font-mono">admins</code> collection. Only UIDs present there can authenticate and write content.
        </p>
      </div>
    </div>
  );
}
