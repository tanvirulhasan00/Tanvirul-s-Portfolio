import { useEffect, useState } from "react";
import { Link, useLoaderData } from "react-router";
import {
  Briefcase,
  Code2,
  Database,
  FileText,
  FolderKanban,
  GraduationCap,
  Loader2,
  Mail,
  Plus,
  Sparkles,
  User,
} from "lucide-react";
import { getAdminDb, hasValidAdminCredentials } from "~/lib/server/firebase-admin";
import { firestoreService } from "~/lib/firestore";
import { toast } from "~/components/ui/toast";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import { adminPath } from "~/lib/admin-path";

interface DashboardCounts {
  projectsTotal: number;
  projectsPublished: number;
  blogTotal: number;
  blogPublished: number;
  skillsTotal: number;
  experiencesTotal: number;
  educationsTotal: number;
  messagesTotal: number;
  messagesUnread: number;
  profileExists: boolean;
}

const EMPTY_COUNTS: DashboardCounts = {
  projectsTotal: 0,
  projectsPublished: 0,
  blogTotal: 0,
  blogPublished: 0,
  skillsTotal: 0,
  experiencesTotal: 0,
  educationsTotal: 0,
  messagesTotal: 0,
  messagesUnread: 0,
  profileExists: false,
};

export function meta() {
  return [{ title: "Dashboard — Portfolio Admin" }];
}

export async function loader() {
  if (!hasValidAdminCredentials()) {
    return { counts: EMPTY_COUNTS, serverLoaded: false };
  }

  try {
    const db = await getAdminDb();
    const [profile, projects, blogPosts, skills, experiences, educations, messages] =
      await Promise.all([
        db.collection("profile").doc("main").get(),
        db.collection("projects").get(),
        db.collection("blogPosts").get(),
        db.collection("skills").get(),
        db.collection("experiences").get(),
        db.collection("educations").get(),
        db.collection("messages").get(),
      ]);

    return {
      serverLoaded: true,
      counts: {
        profileExists: profile.exists,
        projectsTotal: projects.size,
        projectsPublished: projects.docs.filter((d) => d.data().isPublished === true).length,
        blogTotal: blogPosts.size,
        blogPublished: blogPosts.docs.filter((d) => d.data().isPublished === true).length,
        skillsTotal: skills.size,
        experiencesTotal: experiences.size,
        educationsTotal: educations.size,
        messagesTotal: messages.size,
        messagesUnread: messages.docs.filter(
          (d) => d.data().read === false && d.data().archived !== true
        ).length,
      } satisfies DashboardCounts,
    };
  } catch (err) {
    console.warn("Dashboard counts unavailable:", err instanceof Error ? err.message : err);
    return { counts: EMPTY_COUNTS, serverLoaded: false };
  }
}

export async function clientLoader() {
  try {
    const [profile, projects, blogPosts, skills, experiences, educations, messages] =
      await Promise.all([
        firestoreService.profile.get(),
        firestoreService.projects.listAll(),
        firestoreService.blogPosts.listAll(),
        firestoreService.skills.listAll(),
        firestoreService.experiences.listAll(),
        firestoreService.educations.listAll(),
        firestoreService.messages.listAll(),
      ]);

    return {
      serverLoaded: true,
      error: null as string | null,
      counts: {
        profileExists: !!profile,
        projectsTotal: projects.length,
        projectsPublished: projects.filter((p) => p.isPublished).length,
        blogTotal: blogPosts.length,
        blogPublished: blogPosts.filter((p) => p.isPublished).length,
        skillsTotal: skills.length,
        experiencesTotal: experiences.length,
        educationsTotal: educations.length,
        messagesTotal: messages.length,
        messagesUnread: messages.filter((m) => !m.read && !m.archived).length,
      } satisfies DashboardCounts,
    };
  } catch (err) {
    return {
      serverLoaded: true,
      error: err instanceof Error ? err.message : "Failed to load Firestore collections.",
      counts: EMPTY_COUNTS,
    };
  }
}

export default function AdminDashboardPage() {
  const { counts: initialCounts, serverLoaded, error: initialError } = useLoaderData<{
    counts: DashboardCounts;
    serverLoaded: boolean;
    error?: string | null;
  }>();
  const [counts, setCounts] = useState<DashboardCounts>(initialCounts);
  const [loadingClient, setLoadingClient] = useState(!serverLoaded);
  const [firestoreError, setFirestoreError] = useState<string | null>(initialError || null);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    setCounts(initialCounts);
    setFirestoreError(initialError || null);
    if (serverLoaded) setLoadingClient(false);
  }, [initialCounts, initialError, serverLoaded]);

  const loadClientCounts = async () => {
    setLoadingClient(true);
    setFirestoreError(null);
    try {
      const [profile, projects, blogPosts, skills, experiences, educations, messages] =
        await Promise.all([
          firestoreService.profile.get(),
          firestoreService.projects.listAll(),
          firestoreService.blogPosts.listAll(),
          firestoreService.skills.listAll(),
          firestoreService.experiences.listAll(),
          firestoreService.educations.listAll(),
          firestoreService.messages.listAll(),
        ]);

      setCounts({
        profileExists: !!profile,
        projectsTotal: projects.length,
        projectsPublished: projects.filter((p) => p.isPublished).length,
        blogTotal: blogPosts.length,
        blogPublished: blogPosts.filter((p) => p.isPublished).length,
        skillsTotal: skills.length,
        experiencesTotal: experiences.length,
        educationsTotal: educations.length,
        messagesTotal: messages.length,
        messagesUnread: messages.filter((m) => !m.read && !m.archived).length,
      });
    } catch (err) {
      setFirestoreError(err instanceof Error ? err.message : "Failed to load Firestore collections.");
    } finally {
      setLoadingClient(false);
    }
  };

  useEffect(() => {
    if (!serverLoaded) {
      loadClientCounts();
    }
  }, [serverLoaded]);

  const handleSeedFirestore = async () => {
    if (
      counts.profileExists &&
      !confirm(
        "Overwrite the default profile, site settings, skills, experience, education, and starter case files in Firestore with the CV seed data?"
      )
    ) {
      return;
    }

    setSeeding(true);
    try {
      const { written } = await firestoreService.seedInitialData();
      toast.add({
        title: "Firestore populated",
        description: `Wrote ${written} documents. Everything is now live and editable from the Admin Panel.`,
        type: "success",
      });
      await loadClientCounts();
    } catch (err) {
      toast.add({
        title: "Could not seed Firestore",
        description:
          err instanceof Error
            ? err.message
            : "Verify your Firestore database exists and your UID is in the admins collection.",
        type: "error",
      });
    } finally {
      setSeeding(false);
    }
  };

  const cards = [
    {
      title: "Messages",
      value: counts.messagesUnread,
      subtitle: `${counts.messagesUnread} unread · ${counts.messagesTotal} total`,
      link: adminPath("messages"),
      icon: Mail,
      highlight: counts.messagesUnread > 0,
    },
    {
      title: "Case Files",
      value: counts.projectsPublished,
      subtitle: `${counts.projectsPublished} published · ${counts.projectsTotal} total`,
      link: adminPath("projects"),
      icon: FolderKanban,
      highlight: false,
    },
    {
      title: "Blog Posts",
      value: counts.blogPublished,
      subtitle: `${counts.blogPublished} published · ${counts.blogTotal} total`,
      link: adminPath("blog"),
      icon: FileText,
      highlight: false,
    },
    {
      title: "Skills",
      value: counts.skillsTotal,
      subtitle: "Grouped across coverage domains",
      link: adminPath("skills"),
      icon: Code2,
      highlight: false,
    },
    {
      title: "Experience",
      value: counts.experiencesTotal,
      subtitle: "Roles in the work timeline",
      link: adminPath("experience"),
      icon: Briefcase,
      highlight: false,
    },
    {
      title: "Education",
      value: counts.educationsTotal,
      subtitle: "Degrees & academic credentials",
      link: adminPath("education"),
      icon: GraduationCap,
      highlight: false,
    },
  ];

  return (
    <div className="space-y-8 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Live overview of Firestore content (Spark free plan compatible) and incoming contact messages.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to={adminPath("blog/new")}
            className="inline-flex min-h-11 sm:min-h-10 items-center gap-1.5 rounded-md bg-pass px-4 py-2 text-sm font-medium text-pass-foreground hover:bg-pass/90 transition-colors"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            New blog post
          </Link>
          <Link
            to={adminPath("projects")}
            className="inline-flex min-h-11 sm:min-h-10 items-center gap-1.5 rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add case file
          </Link>
        </div>
      </div>

      <FirestoreErrorBanner error={firestoreError} />

      {/* Firestore seed / initialization card */}
      <div
        className={`rounded-lg border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          !loadingClient && !counts.profileExists
            ? "border-warn/50 bg-warn/8"
            : "border-border bg-panel"
        }`}
      >
        <div className="flex items-start gap-3">
          <Database
            className={`h-5 w-5 mt-0.5 shrink-0 ${
              !loadingClient && !counts.profileExists ? "text-warn" : "text-pass"
            }`}
            aria-hidden="true"
          />
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              {!loadingClient && !counts.profileExists
                ? "Initialize Firestore with your CV data"
                : "Firestore portfolio data"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {!loadingClient && !counts.profileExists
                ? "Your Firestore database is currently empty. Click once to populate profile, skills, experience, education, socials, and case files — then edit everything from the sidebar."
                : "All portfolio content is stored in Cloud Firestore (Spark free tier) and editable across the Admin Panel sections."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSeedFirestore}
          disabled={seeding}
          className="inline-flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 disabled:opacity-60 transition-colors shrink-0"
        >
          {seeding && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {seeding
            ? "Writing to Firestore..."
            : counts.profileExists
            ? "Re-seed starter CV data"
            : "Seed starter CV data"}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(({ title, value, subtitle, link, icon: Icon, highlight }) => (
          <Link
            key={title}
            to={link}
            className={`rounded-lg border bg-panel p-5 transition-colors hover:border-pass/50 ${
              highlight ? "border-pass/40" : "border-border"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">{title}</span>
              <Icon
                className={`h-5 w-5 ${highlight ? "text-pass" : "text-muted-foreground"}`}
                aria-hidden="true"
              />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-ink">
              {loadingClient ? "…" : value}
            </p>
            <p className="mt-1 font-mono text-xs text-muted-foreground">{subtitle}</p>
          </Link>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-panel p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <User className="h-5 w-5 text-pass mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Profile, photo & résumé
            </h2>
            <p className="text-sm text-muted-foreground">
              Update your bio, availability status, profile photo, or résumé PDF link.
            </p>
          </div>
        </div>
        <Link
          to={adminPath("profile")}
          className="inline-flex min-h-11 sm:min-h-10 items-center justify-center rounded-md border border-border bg-panel px-4 py-2 text-sm font-medium text-ink hover:bg-muted transition-colors shrink-0"
        >
          Manage profile
        </Link>
      </div>
    </div>
  );
}
