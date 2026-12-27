import { useEffect, useMemo, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  redirect,
  useLoaderData,
  useLocation,
  useNavigation,
  type LoaderFunction,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import {
  Briefcase,
  Code2,
  ExternalLink,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Link2,
  LogOut,
  Mail,
  Menu,
  MessageSquareQuote,
  Settings,
  User,
  X,
} from "lucide-react";
import { getSessionFromCookie } from "~/lib/server/auth";
import { getAdminDb, hasValidAdminCredentials } from "~/lib/server/firebase-admin";
import { getFirebaseAuth } from "~/lib/firebase/client";
import { firestoreService } from "~/lib/firestore";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { Breadcrumb, type BreadcrumbItem } from "~/components/ui/breadcrumb";
import { ThemeToggle } from "~/components/ui/theme-toggle";
import { AdminMobileDrawer } from "~/components/admin/AdminMobileDrawer";
import { ADMIN_BASE_PATH, ADMIN_BASE_SEGMENT, ADMIN_LOGIN_PATH, adminPath } from "~/lib/admin-path";
import type { AdminUser } from "~/types";

export function meta() {
  return [{ name: "robots", content: "noindex, nofollow" }];
}

export function headers() {
  return {
    "X-Robots-Tag": "noindex, nofollow",
  };
}

export const loader: LoaderFunction = async ({ request }) => {
  const bootstrapAdminUid =
    process.env.ADMIN_UID?.trim() || "0iQU5d51WMbNUz29wXLUUDDSdig2";
  const session = await getSessionFromCookie(request);

  if (!session) {
    throw redirect(ADMIN_LOGIN_PATH);
  }

  if (hasValidAdminCredentials()) {
    const db = await getAdminDb();
    const adminDoc = await db.collection("admins").doc(session.uid).get();
    if (!adminDoc.exists) {
      if (session.uid === bootstrapAdminUid) {
        return { user: session };
      }
      throw redirect(ADMIN_LOGIN_PATH);
    }
    const adminUser = adminDoc.data() as AdminUser;
    return { user: { ...session, ...adminUser } };
  }

  return { user: session };
};

// Avoid hitting the server loader on every sibling sidebar navigation inside /admin/*
export function shouldRevalidate({
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (!formMethod) return false;
  return defaultShouldRevalidate;
}

const NAV_ITEMS = [
  { to: ADMIN_BASE_PATH, label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: adminPath("profile"), label: "Profile", icon: User, end: false },
  { to: adminPath("socials"), label: "Socials", icon: Link2, end: false },
  { to: adminPath("skills"), label: "Skills", icon: Code2, end: false },
  { to: adminPath("experience"), label: "Experience", icon: Briefcase, end: false },
  { to: adminPath("education"), label: "Education", icon: GraduationCap, end: false },
  { to: adminPath("projects"), label: "Projects", icon: FolderKanban, end: false },
  { to: adminPath("testimonials"), label: "Testimonials", icon: MessageSquareQuote, end: false },
  { to: adminPath("blog"), label: "Blog", icon: FileText, end: false },
  { to: adminPath("messages"), label: "Messages", icon: Mail, end: false },
  { to: adminPath("settings"), label: "Settings", icon: Settings, end: false },
];

const SEGMENT_LABELS: Record<string, string> = {
  profile: "Profile",
  socials: "Socials",
  skills: "Skills",
  experience: "Experience",
  education: "Education",
  projects: "Projects",
  testimonials: "Testimonials",
  blog: "Blog",
  new: "New Post",
  edit: "Edit Post",
  messages: "Messages",
  settings: "Settings",
};

function buildAdminBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const trimmed = pathname.replace(/\/+$/, "");
  if (trimmed === ADMIN_BASE_PATH) {
    return [{ label: "Admin", to: ADMIN_BASE_PATH }, { label: "Dashboard" }];
  }

  const prefixRegex = new RegExp(`^/${ADMIN_BASE_SEGMENT}/?`);
  const parts = trimmed.replace(prefixRegex, "").split("/").filter(Boolean);
  const items: BreadcrumbItem[] = [{ label: "Admin", to: ADMIN_BASE_PATH }];

  if (parts[0] === "blog" && parts[1] === "new") {
    items.push({ label: "Blog", to: adminPath("blog") });
    items.push({ label: "New Post" });
    return items;
  }

  if (parts[0] === "blog" && parts[2] === "edit") {
    items.push({ label: "Blog", to: adminPath("blog") });
    items.push({ label: "Edit Post" });
    return items;
  }

  let acc = ADMIN_BASE_PATH;
  parts.forEach((seg, idx) => {
    acc += `/${seg}`;
    const label = SEGMENT_LABELS[seg] || seg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    items.push(idx === parts.length - 1 ? { label } : { label, to: acc });
  });

  return items;
}

export default function AdminLayout() {
  const { user } = useLoaderData<{
    user: { uid: string; email: string; displayName?: string; photoURL?: string; role: string };
  }>();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clientAuthMissing, setClientAuthMissing] = useState(false);
  const location = useLocation();
  const navigation = useNavigation();

  const isNavigating = navigation.state !== "idle";
  const pendingPath = navigation.location?.pathname;

  const breadcrumbs = useMemo(
    () => buildAdminBreadcrumbs(pendingPath || location.pathname),
    [pendingPath, location.pathname]
  );

  useEffect(() => {
    const auth = getFirebaseAuth();
    let unsub: (() => void) | undefined;
    let warmed = false;

    const warmAdminCollections = () => {
      if (warmed || !auth.currentUser) return;
      warmed = true;
      // Pre-warm Firestore in-memory cache quietly in background so sidebar switches are 0ms
      Promise.allSettled([
        firestoreService.profile.get(),
        firestoreService.site.get(),
        firestoreService.socials.listAll(),
        firestoreService.skillGroups.listAll(),
        firestoreService.skills.listAll(),
        firestoreService.experiences.listAll(),
        firestoreService.educations.listAll(),
        firestoreService.projects.listAll(),
        firestoreService.testimonials.listAll(),
        firestoreService.blogPosts.listAll(),
        firestoreService.messages.listAll(),
      ]);
    };

    auth.authStateReady().then(() => {
      setClientAuthMissing(!auth.currentUser);
      if (auth.currentUser) {
        setTimeout(warmAdminCollections, 150);
      }
      unsub = onAuthStateChanged(auth, (u) => {
        setClientAuthMissing(!u);
        if (u) warmAdminCollections();
      });
    });

    return () => unsub?.();
  }, []);

  const handleLogout = async () => {
    firestoreService.clearCache();
    try {
      await signOut(getFirebaseAuth());
    } catch {
      // Proceed to clear server cookie even if client signOut fails
    }
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    window.location.assign(ADMIN_LOGIN_PATH);
  };

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const renderNavContent = (isDrawer: boolean) => (
    <>
      <div className="flex items-center justify-between h-16 px-5 border-b border-border shrink-0">
        <Link
          to={ADMIN_BASE_PATH}
          prefetch="intent"
          onClick={() => isDrawer && setSidebarOpen(false)}
          className="flex items-center gap-2 font-display text-lg font-bold text-ink"
        >
          <span className="h-2 w-2 rounded-full bg-pass" aria-hidden="true" />
          Portfolio Admin
        </Link>
        {isDrawer && (
          <button
            type="button"
            autoFocus
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-ink"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Admin navigation" className="flex-1 py-3 px-3 space-y-1 overflow-y-auto overscroll-y-contain">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            prefetch="intent"
            onClick={() => isDrawer && setSidebarOpen(false)}
            className={({ isActive, isPending }) =>
              `flex items-center gap-3 px-3 min-h-11 lg:min-h-10 py-2 text-sm font-medium rounded-md transition-colors ${
                isActive || isPending
                  ? "bg-pass/12 text-pass"
                  : "text-muted-foreground hover:text-ink hover:bg-muted/70"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-border space-y-1 shrink-0">
        <ThemeToggle showLabel />
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full flex items-center gap-2.5 px-3 min-h-11 lg:min-h-10 py-2 text-sm text-muted-foreground hover:text-ink hover:bg-muted/70 rounded-md transition-colors"
        >
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          View live site
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 min-h-11 lg:min-h-10 py-2 text-sm text-muted-foreground hover:text-signal hover:bg-signal/10 rounded-md transition-colors"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop sidebar */}
      <aside className="w-64 bg-panel border-r border-border hidden lg:flex flex-col shrink-0 sticky top-0 h-screen">
        {renderNavContent(false)}
      </aside>

      {/* Mobile native top-layer swipeable drawer */}
      <AdminMobileDrawer
        id="admin-mobile-drawer"
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
      >
        {renderNavContent(true)}
      </AdminMobileDrawer>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="border-b border-border bg-panel/95 backdrop-blur supports-[backdrop-filter]:bg-panel/85 sticky top-0 z-20">
          {/* Top slim navigation progress bar */}
          <div className="h-0.5 w-full bg-transparent overflow-hidden">
            {isNavigating && (
              <div className="h-full w-full bg-pass animate-pulse" aria-hidden="true" />
            )}
          </div>

          <div className="min-h-16 py-2 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-expanded={sidebarOpen}
                aria-controls="admin-mobile-drawer"
                className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-ink shrink-0"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1">
                <Breadcrumb items={breadcrumbs} />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="hidden md:inline text-xs text-muted-foreground truncate max-w-[200px]">
                {user?.displayName || user?.email}
              </span>
              <span className="hidden sm:inline-flex rounded bg-pass/10 px-2 py-0.5 font-mono text-[11px] font-medium text-pass">
                {user?.role || "admin"}
              </span>
              <ThemeToggle />
              <Link
                to="/"
                className="inline-flex min-h-10 sm:min-h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-panel px-2.5 sm:px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted transition-colors"
                aria-label="View public site"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">View site</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 min-w-0 w-full p-4 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
          {clientAuthMissing && (
            <div
              role="alert"
              className="rounded-lg border border-warn/40 bg-warn/10 px-4 py-3 text-sm text-ink flex flex-wrap items-center justify-between gap-3"
            >
              <span>
                Your browser Firebase Auth session expired. Sign in again so Firestore writes succeed.
              </span>
              <Link
                to={ADMIN_LOGIN_PATH}
                className="rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-paper hover:bg-ink/90"
              >
                Sign in again
              </Link>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
