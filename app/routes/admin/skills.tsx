import { useEffect, useState } from "react";
import { firestoreService } from "~/lib/firestore";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import type { Skill, SkillGroup } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Skills — Admin Panel" }];
}

export async function clientLoader() {
  try {
    const [groups, skills] = await Promise.all([
      firestoreService.skillGroups.listAll(),
      firestoreService.skills.listAll(),
    ]);
    return { groups, skills, error: null as string | null };
  } catch (err) {
    return {
      groups: [] as SkillGroup[],
      skills: [] as Skill[],
      error: err instanceof Error ? err.message : "Failed to load skills.",
    };
  }
}
clientLoader.hydrate = true as const;

const inputCls = "w-full min-h-11 sm:min-h-10 rounded-md border border-border bg-panel px-3 py-2 text-base sm:text-sm text-ink outline-none focus:border-pass focus:ring-1 focus:ring-pass";
const btnSm = "min-h-10 sm:min-h-8 rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted";
const btnDangerSm = "min-h-10 sm:min-h-8 rounded-md border border-signal/30 bg-panel px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/10";

export default function AdminSkillsPage({
  loaderData,
}: {
  loaderData?: { groups: SkillGroup[]; skills: Skill[]; error: string | null };
}) {
  const [groups, setGroups] = useState<SkillGroup[]>(loaderData?.groups || []);
  const [skills, setSkills] = useState<Skill[]>(loaderData?.skills || []);

  useEffect(() => {
    if (loaderData?.groups) setGroups(loaderData.groups);
    if (loaderData?.skills) setSkills(loaderData.skills);
  }, [loaderData?.groups, loaderData?.skills]);

  const [groupForm, setGroupForm] = useState({ name: "", description: "", isPublished: true });
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);

  const [skillForm, setSkillForm] = useState({
    groupId: "",
    name: "",
    level: "intermediate" as Skill["level"],
    isPublished: true,
  });
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);

  // ---- Groups ----
  const submitGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingGroupId) {
        await firestoreService.skillGroups.update(editingGroupId, { ...groupForm });
        setGroups((prev) => prev.map((g) => (g.id === editingGroupId ? { ...g, ...groupForm } : g)));
      } else {
        await firestoreService.skillGroups.create({ ...groupForm, order: Date.now() });
        setGroups(await firestoreService.skillGroups.listAll());
      }
      setGroupForm({ name: "", description: "", isPublished: true });
      setEditingGroupId(null);
    } catch {
      alert("Failed to save skill group");
    }
  };

  const startEditGroup = (g: SkillGroup) => {
    setEditingGroupId(g.id);
    setGroupForm({ name: g.name, description: g.description || "", isPublished: g.isPublished });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const removeGroup = async (g: SkillGroup) => {
    if (!confirm(`Delete group "${g.name}"? Skills in it will remain but be ungrouped.`)) return;
    try {
      await firestoreService.skillGroups.delete(g.id);
      setGroups((prev) => prev.filter((x) => x.id !== g.id));
    } catch {
      alert("Failed to delete group");
    }
  };

  // ---- Skills ----
  const submitSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillForm.groupId) {
      alert("Create a skill group first, then select it here.");
      return;
    }
    try {
      if (editingSkillId) {
        await firestoreService.skills.update(editingSkillId, { ...skillForm });
        setSkills((prev) => prev.map((s) => (s.id === editingSkillId ? { ...s, ...skillForm } : s)));
      } else {
        await firestoreService.skills.create({ ...skillForm, order: Date.now() });
        setSkills(await firestoreService.skills.listAll());
      }
      setSkillForm({ groupId: "", name: "", level: "intermediate", isPublished: true });
      setEditingSkillId(null);
    } catch {
      alert("Failed to save skill");
    }
  };

  const startEditSkill = (s: Skill) => {
    setEditingSkillId(s.id);
    setSkillForm({ groupId: s.groupId, name: s.name, level: s.level, isPublished: s.isPublished });
  };

  const removeSkill = async (id: string) => {
    if (!confirm("Delete this skill?")) return;
    try {
      await firestoreService.skills.delete(id);
      setSkills((prev) => prev.filter((s) => s.id !== id));
    } catch {
      alert("Failed to delete skill");
    }
  };

  const groupName = (id: string) => groups.find((g) => g.id === id)?.name || "—";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Skills</h1>
        <p className="text-sm text-ink/60">Skill groups and the skills inside them, shown on the home page.</p>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <div className="grid gap-6 lg:grid-cols-2 items-start">
        {/* Groups */}
        <div className="space-y-4 min-w-0">
          <form onSubmit={submitGroup} className="rounded-xl border border-border bg-panel p-4 sm:p-6 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-ink">{editingGroupId ? "Edit Group" : "New Group"}</h2>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink/80">Name</label>
              <input value={groupForm.name} onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })} className={inputCls} placeholder="Test Automation" required />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink/80">Description</label>
              <input value={groupForm.description} onChange={(e) => setGroupForm({ ...groupForm, description: e.target.value })} className={inputCls} />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink/80">
              <input type="checkbox" checked={groupForm.isPublished} onChange={(e) => setGroupForm({ ...groupForm, isPublished: e.target.checked })} className="accent-[#0E7C66]" />
              Published
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="min-h-11 rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-paper shadow hover:bg-ink/90">
                {editingGroupId ? "Update Group" : "Add Group"}
              </button>
              {editingGroupId && (
                <button type="button" onClick={() => { setEditingGroupId(null); setGroupForm({ name: "", description: "", isPublished: true }); }} className={btnSm}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Groups mobile list */}
          <div className="md:hidden space-y-2.5">
            {groups.length === 0 ? (
              <p className="rounded-xl border border-border bg-panel p-5 text-sm text-muted-foreground">No groups yet.</p>
            ) : (
              groups.map((g) => (
                <article key={g.id} className="rounded-xl border border-border bg-panel p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink text-sm">{g.name}</span>
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${g.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                      {g.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70">
                    <button type="button" onClick={() => startEditGroup(g)} className={btnSm}>Edit</button>
                    <button type="button" onClick={() => removeGroup(g)} className={btnDangerSm}>Delete</button>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Groups desktop table */}
          <div className="hidden md:block rounded-xl border border-border bg-panel shadow-sm overflow-x-auto">
            {groups.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">No groups yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-paper text-left text-muted-foreground">
                    <th className="p-3 font-semibold">Group</th>
                    <th className="p-3 font-semibold">Status</th>
                    <th className="p-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.id} className="border-b border-border last:border-0">
                      <td className="p-3 font-medium text-ink">{g.name}</td>
                      <td className="p-3">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${g.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                          {g.isPublished ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => startEditGroup(g)} className={btnSm}>Edit</button>
                          <button type="button" onClick={() => removeGroup(g)} className={btnDangerSm}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Skills */}
        <div className="space-y-4 min-w-0">
          <form onSubmit={submitSkill} className="rounded-xl border border-border bg-panel p-4 sm:p-6 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-ink">{editingSkillId ? "Edit Skill" : "New Skill"}</h2>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink/80">Group</label>
              <select value={skillForm.groupId} onChange={(e) => setSkillForm({ ...skillForm, groupId: e.target.value })} className={inputCls} required>
                <option value="">Select a group…</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink/80">Skill name</label>
                <input value={skillForm.name} onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })} className={inputCls} placeholder="Playwright" required />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink/80">Level</label>
                <select value={skillForm.level} onChange={(e) => setSkillForm({ ...skillForm, level: e.target.value as Skill["level"] })} className={inputCls}>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                  <option value="expert">Expert</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink/80">
              <input type="checkbox" checked={skillForm.isPublished} onChange={(e) => setSkillForm({ ...skillForm, isPublished: e.target.checked })} className="accent-[#0E7C66]" />
              Published
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" className="min-h-11 rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-paper shadow hover:bg-ink/90">
                {editingSkillId ? "Update Skill" : "Add Skill"}
              </button>
              {editingSkillId && (
                <button type="button" onClick={() => { setEditingSkillId(null); setSkillForm({ groupId: "", name: "", level: "intermediate", isPublished: true }); }} className={btnSm}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Skills mobile list */}
          <div className="md:hidden space-y-2.5">
            {skills.length === 0 ? (
              <p className="rounded-xl border border-border bg-panel p-5 text-sm text-muted-foreground">No skills yet.</p>
            ) : (
              skills.map((s) => (
                <article key={s.id} className="rounded-xl border border-border bg-panel p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-ink text-sm">{s.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">
                        {groupName(s.groupId)} · {s.level}
                      </p>
                    </div>
                    <span className={`inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                      {s.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/70">
                    <button type="button" onClick={() => startEditSkill(s)} className={btnSm}>Edit</button>
                    <button type="button" onClick={() => removeSkill(s.id)} className={btnDangerSm}>Delete</button>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Skills desktop table */}
          <div className="hidden md:block rounded-xl border border-border bg-panel shadow-sm overflow-x-auto">
            {skills.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">No skills yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-paper text-left text-muted-foreground">
                    <th className="p-3 font-semibold">Skill</th>
                    <th className="p-3 font-semibold">Group</th>
                    <th className="p-3 font-semibold">Level</th>
                    <th className="p-3 font-semibold">Status</th>
                    <th className="p-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {skills.map((s) => (
                    <tr key={s.id} className="border-b border-border last:border-0">
                      <td className="p-3 font-medium text-ink">{s.name}</td>
                      <td className="p-3 text-muted-foreground">{groupName(s.groupId)}</td>
                      <td className="p-3 text-muted-foreground capitalize">{s.level}</td>
                      <td className="p-3">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${s.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"}`}>
                          {s.isPublished ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => startEditSkill(s)} className={btnSm}>Edit</button>
                          <button type="button" onClick={() => removeSkill(s.id)} className={btnDangerSm}>Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
