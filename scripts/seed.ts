import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "../app/lib/server/firebase-admin.ts";
import {
  FALLBACK_EDUCATIONS,
  FALLBACK_EXPERIENCES,
  FALLBACK_PROFILE,
  FALLBACK_PROJECTS,
  FALLBACK_SITE_SETTINGS,
  FALLBACK_SKILLS_BY_GROUP,
  FALLBACK_SOCIALS,
} from "../app/lib/fallback-data.ts";

function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

async function seed() {
  console.log("Seeding Cloud Firestore (Spark free plan compatible)...");
  const db = await getAdminDb();
  const now = Timestamp.now();
  const batch = db.batch();
  let count = 0;

  // 1. Profile
  const { id: _pId, createdAt: _pC, updatedAt: _pU, ...profileFields } = FALLBACK_PROFILE;
  batch.set(db.collection("profile").doc("main"), {
    ...stripUndefined(profileFields as Record<string, unknown>),
    createdAt: now,
    updatedAt: now,
  });
  count++;

  // 2. Site Settings
  const { id: _sId, createdAt: _sC, updatedAt: _sU, ...siteFields } = FALLBACK_SITE_SETTINGS;
  batch.set(db.collection("site").doc("main"), {
    ...stripUndefined(siteFields as Record<string, unknown>),
    createdAt: now,
    updatedAt: now,
  });
  count++;

  // 3. Socials
  for (const social of FALLBACK_SOCIALS) {
    const { id, createdAt: _c, updatedAt: _u, ...fields } = social;
    batch.set(db.collection("socials").doc(id), {
      ...stripUndefined(fields as Record<string, unknown>),
      createdAt: now,
      updatedAt: now,
    });
    count++;
  }

  // 4. Skill Groups & Skills
  for (const group of FALLBACK_SKILLS_BY_GROUP) {
    const { id, skills, createdAt: _c, updatedAt: _u, ...groupFields } = group;
    batch.set(db.collection("skillGroups").doc(id), {
      ...stripUndefined(groupFields as Record<string, unknown>),
      createdAt: now,
      updatedAt: now,
    });
    count++;

    for (const skill of skills) {
      const { id: skillId, createdAt: _sc, updatedAt: _su, ...skillFields } = skill;
      batch.set(db.collection("skills").doc(skillId), {
        ...stripUndefined(skillFields as Record<string, unknown>),
        createdAt: now,
        updatedAt: now,
      });
      count++;
    }
  }

  // 5. Experience
  for (const exp of FALLBACK_EXPERIENCES) {
    const { id, createdAt: _c, updatedAt: _u, ...fields } = exp;
    batch.set(db.collection("experiences").doc(id), {
      ...stripUndefined(fields as Record<string, unknown>),
      createdAt: now,
      updatedAt: now,
    });
    count++;
  }

  // 6. Education
  for (const edu of FALLBACK_EDUCATIONS) {
    const { id, createdAt: _c, updatedAt: _u, ...fields } = edu;
    batch.set(db.collection("educations").doc(id), {
      ...stripUndefined(fields as Record<string, unknown>),
      createdAt: now,
      updatedAt: now,
    });
    count++;
  }

  // 7. Projects / Case Files
  for (const proj of FALLBACK_PROJECTS) {
    const { id, createdAt: _c, updatedAt: _u, ...fields } = proj;
    batch.set(db.collection("projects").doc(id), {
      ...stripUndefined(fields as Record<string, unknown>),
      createdAt: now,
      updatedAt: now,
    });
    count++;
  }

  // 8. Admin allowlist entry (defaults to owner UID; overridable via ADMIN_UID / ADMIN_EMAIL)
  const adminUid = process.env.ADMIN_UID?.trim() || "0iQU5d51WMbNUz29wXLUUDDSdig2";
  const adminEmail = process.env.ADMIN_EMAIL?.trim() || FALLBACK_PROFILE.email;
  if (adminUid && adminEmail) {
    batch.set(db.collection("admins").doc(adminUid), {
      uid: adminUid,
      email: adminEmail,
      displayName: FALLBACK_PROFILE.name,
      role: "admin",
      createdAt: now,
    });
    count++;
    console.log(`Adding admin allowlist entry for ${adminEmail} (${adminUid})`);
  }

  await batch.commit();
  console.log(`Seed complete: wrote ${count} documents to Cloud Firestore.`);
}

seed().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
