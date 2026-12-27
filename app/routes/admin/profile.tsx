import { useEffect, useState } from "react";
import { firestoreService } from "~/lib/firestore";
import { FileUploadField } from "~/components/admin/FileUploadField";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import { toast } from "~/components/ui/toast";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Profile — Portfolio Admin" }];
}

export async function clientLoader() {
  try {
    const profile = await firestoreService.profile.get();
    return { profile: profile || null, error: null as string | null };
  } catch (err) {
    return {
      profile: null,
      error: err instanceof Error ? err.message : "Failed to load profile from Firestore.",
    };
  }
}
clientLoader.hydrate = true as const;

export default function AdminProfilePage({
  loaderData,
}: {
  loaderData?: { profile: any; error: string | null };
}) {
  const initial = loaderData?.profile || {};
  const [exists, setExists] = useState(!!initial?.id);
  const [form, setForm] = useState({
    name: initial.name || "",
    title: initial.title || "",
    location: initial.location || "",
    email: initial.email || "",
    phone: initial.phone || "",
    showPhone: !!initial.showPhone,
    availability: (initial.availability || "available") as "available" | "busy",
    website: initial.website || "",
    summary: initial.summary || "",
    avatarUrl: initial.avatarUrl || "",
    resumeUrl: initial.resumeUrl || "",
    isPublished: initial.isPublished !== false,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const p = loaderData?.profile;
    if (!p) return;
    setExists(!!p.id);
    setForm({
      name: p.name || "",
      title: p.title || "",
      location: p.location || "",
      email: p.email || "",
      phone: p.phone || "",
      showPhone: !!p.showPhone,
      availability: (p.availability || "available") as "available" | "busy",
      website: p.website || "",
      summary: p.summary || "",
      avatarUrl: p.avatarUrl || "",
      resumeUrl: p.resumeUrl || "",
      isPublished: p.isPublished !== false,
    });
  }, [loaderData?.profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        title: form.title.trim(),
        location: form.location.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        showPhone: form.showPhone,
        availability: form.availability,
        website: form.website.trim(),
        summary: form.summary.trim(),
        avatarUrl: form.avatarUrl.trim(),
        resumeUrl: form.resumeUrl.trim(),
        isPublished: form.isPublished,
        order: initial.order ?? 0,
      };
      if (exists) {
        await firestoreService.profile.update(payload);
      } else {
        await firestoreService.profile.set(payload);
        setExists(true);
      }
      toast.add({
        title: "Profile saved",
        description: "Your public portfolio profile has been updated.",
        type: "success",
      });
    } catch (err) {
      toast.add({
        title: "Could not save profile",
        description: err instanceof Error ? err.message : "Check your Firebase permissions and try again.",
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
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Profile</h1>
        <p className="text-sm text-muted-foreground">
          Your public identity, availability, headshot, and résumé PDF.
        </p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <form
        onSubmit={handleSubmit}
        className="rounded-lg border border-border bg-panel p-4 sm:p-6 space-y-5"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="profile-name" className="text-xs font-semibold text-ink/80">
              Full name
            </label>
            <input
              id="profile-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-title" className="text-xs font-semibold text-ink/80">
              Title
            </label>
            <input
              id="profile-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className={inputCls}
              placeholder="Software Quality Assurance Engineer"
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-email" className="text-xs font-semibold text-ink/80">
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputCls}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-availability" className="text-xs font-semibold text-ink/80">
              Availability status
            </label>
            <select
              id="profile-availability"
              value={form.availability}
              onChange={(e) =>
                setForm({ ...form, availability: e.target.value as "available" | "busy" })
              }
              className={inputCls}
            >
              <option value="available">Available for roles</option>
              <option value="busy">Currently engaged</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-location" className="text-xs font-semibold text-ink/80">
              Location
            </label>
            <input
              id="profile-location"
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-website" className="text-xs font-semibold text-ink/80">
              Website
            </label>
            <input
              id="profile-website"
              type="url"
              value={form.website}
              onChange={(e) => setForm({ ...form, website: e.target.value })}
              className={inputCls}
              placeholder="https://..."
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="profile-phone" className="text-xs font-semibold text-ink/80">
              Phone (optional)
            </label>
            <input
              id="profile-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={inputCls}
            />
            <label className="flex items-center gap-2 text-xs text-muted-foreground pt-1">
              <input
                type="checkbox"
                checked={form.showPhone}
                onChange={(e) => setForm({ ...form, showPhone: e.target.checked })}
                className="accent-[#0E7C66]"
              />
              Show phone number publicly (hidden by default)
            </label>
          </div>

          <div className="md:col-span-2 grid gap-5 md:grid-cols-2 pt-2 border-t border-border">
            <FileUploadField
              label="Profile photo"
              value={form.avatarUrl}
              onChange={(url) => setForm({ ...form, avatarUrl: url })}
              folder="profile"
              accept="image/*"
              acceptedTypes={["image/*"]}
              maxSizeMB={5}
              hint="PNG, JPG, or WebP up to 5 MB."
              preview="image"
            />
            <FileUploadField
              label="Résumé / CV (PDF)"
              value={form.resumeUrl}
              onChange={(url) => setForm({ ...form, resumeUrl: url })}
              folder="resume"
              accept="application/pdf,.pdf"
              acceptedTypes={["application/pdf"]}
              maxSizeMB={10}
              placeholder="https://.../resume.pdf"
              hint="Upload PDF up to 10 MB or paste an external link."
              preview="file"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="profile-summary" className="text-xs font-semibold text-ink/80">
              Summary
            </label>
            <textarea
              id="profile-summary"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              rows={4}
              className={inputCls}
              required
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink/80 md:col-span-2">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
              className="accent-[#0E7C66]"
            />
            Published (visible on public site)
          </label>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-md bg-ink px-6 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90 disabled:opacity-60 transition-colors"
          >
            {saving ? "Saving changes..." : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
