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
    "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";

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
        className="rounded-lg border border-border bg-panel p-4 sm:p-6 space-y-5"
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
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="meta-title" className="text-xs font-semibold text-ink/80">
                SEO meta title
              </label>
              <span
                className={`font-mono text-[11px] ${
                  form.metaTitle.length > 65
                    ? "text-signal"
                    : form.metaTitle.length >= 45
                    ? "text-pass"
                    : "text-muted-foreground"
                }`}
              >
                {form.metaTitle.length}/60 chars
              </span>
            </div>
            <input
              id="meta-title"
              value={form.metaTitle}
              onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
              className={inputCls}
              placeholder="Tanvirul Hasan — Software Quality Assurance (SQA) Engineer"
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
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="meta-desc" className="text-xs font-semibold text-ink/80">
                SEO meta description
              </label>
              <span
                className={`font-mono text-[11px] ${
                  form.metaDescription.length > 160
                    ? "text-signal"
                    : form.metaDescription.length >= 120
                    ? "text-pass"
                    : "text-muted-foreground"
                }`}
              >
                {form.metaDescription.length}/160 chars
              </span>
            </div>
            <textarea
              id="meta-desc"
              value={form.metaDescription}
              onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
              rows={3}
              className={inputCls}
              placeholder="Include core keywords naturally (SQA Engineer, Manual & Automated Testing, Selenium, Postman API testing, Jira, TestRail)."
            />
          </div>

          {/* Live Google SERP Preview */}
          <div className="md:col-span-2 rounded-md border border-border bg-paper/60 p-4 space-y-1.5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
              Google Search Snippet Preview
            </p>
            <p className="text-xs text-muted-foreground truncate">
              tanvirul-s-portfolio-wkl2.vercel.app
            </p>
            <p className="text-base font-medium text-[#1a0dab] dark:text-[#8ab4f8] leading-snug line-clamp-1">
              {form.metaTitle || `${form.siteName} — Software Quality Assurance (SQA) Engineer`}
            </p>
            <p className="text-xs text-ink/80 leading-relaxed line-clamp-2">
              {form.metaDescription ||
                "Add a concise 140–160 character SEO description with your primary QA & engineering keywords."}
            </p>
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
            className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save settings"}
          </button>
        </div>
      </form>

      <div className="rounded-lg border border-border bg-panel p-5 space-y-3">
        <h2 className="font-display font-semibold text-ink text-sm">
          Technical SEO & Search Discovery
        </h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Your portfolio automatically serves dynamic JSON-LD structured data, canonical URLs, Open Graph cards, keyword tags (synced from your Skills, Projects, and Blog tags), and search engine feeds:
        </p>
        <div className="flex flex-wrap gap-2 text-xs font-mono">
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded border border-border bg-paper px-2.5 py-1 text-pass hover:underline"
          >
            /sitemap.xml
          </a>
          <a
            href="/robots.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded border border-border bg-paper px-2.5 py-1 text-pass hover:underline"
          >
            /robots.txt
          </a>
          <a
            href="/rss.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded border border-border bg-paper px-2.5 py-1 text-pass hover:underline"
          >
            /rss.xml
          </a>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-panel p-5">
        <h2 className="font-display font-semibold text-ink text-sm">Admin allowlist</h2>
        <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
          Admin accounts are controlled by the Firestore <code className="bg-paper px-1 py-0.5 rounded font-mono">admins</code> collection. Only UIDs present there can authenticate and write content.
        </p>
      </div>
    </div>
  );
}
