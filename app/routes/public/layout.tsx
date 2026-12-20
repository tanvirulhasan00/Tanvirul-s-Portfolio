import { useEffect } from "react";
import {
  Outlet,
  Link,
  NavLink,
  useLocation,
  useLoaderData,
  useNavigation,
  type ShouldRevalidateFunctionArgs,
} from "react-router";
import { Download, Menu, X } from "lucide-react";
import { getPublicLayoutData, type PublicLayoutData } from "~/lib/server/public-data";
import { useAppDispatch, useAppSelector } from "~/store/hooks";
import { setMobileNav as setMobileNavAction } from "~/store/uiSlice";
import { SocialIcon } from "~/components/public/SocialIcon";

export async function loader() {
  return getPublicLayoutData();
}

// Don't re-fetch header/footer layout data on every public page transition
export function shouldRevalidate({
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (!formMethod) return false;
  return defaultShouldRevalidate;
}

export default function PublicLayout() {
  const { profile, siteSettings, socials } = useLoaderData<PublicLayoutData>();
  const location = useLocation();
  const navigation = useNavigation();
  const isNavigating = navigation.state !== "idle";
  const dispatch = useAppDispatch();
  const mobileNavOpen = useAppSelector((s) => s.ui.mobileNavOpen);

  const setMobileNav = (open: boolean) => dispatch(setMobileNavAction(open));

  // Close mobile nav on route changes or Escape key
  useEffect(() => {
    setMobileNav(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileNav(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileNavOpen]);

  const navLinks = [
    { href: "/", label: "Overview", end: true },
    { href: "/work", label: "Work", end: false },
    { href: "/blog", label: "Blog", end: false },
  ];

  if (siteSettings.maintenanceMode) {
    return (
      <div className="min-h-screen bg-paper text-ink flex items-center justify-center px-6 py-20">
        <main className="max-w-lg w-full rounded-lg border border-border bg-panel p-8">
          <p className="font-mono text-xs text-warn mb-2">STATUS: MAINTENANCE</p>
          <h1 className="font-display text-2xl font-bold text-ink">
            {profile.name} — Portfolio is updating
          </h1>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            Scheduled maintenance is underway. Check back shortly, or reach out directly via email.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={`mailto:${profile.email}`}
              className="inline-flex min-h-11 items-center rounded-md bg-ink px-4 py-2 text-sm font-medium text-paper hover:bg-ink/90 transition-colors"
            >
              Email {profile.email}
            </a>
            <Link
              to="/admin/login"
              className="inline-flex min-h-11 items-center rounded-md border border-border px-4 py-2 text-sm font-medium text-ink hover:bg-muted transition-colors"
            >
              Admin sign in
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <a
        href="#main-content"
        className="visually-hidden focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-paper focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 w-full border-b border-border bg-panel/90 backdrop-blur supports-[backdrop-filter]:bg-panel/80">
        <div className="h-0.5 w-full bg-transparent overflow-hidden">
          {isNavigating && (
            <div className="h-full w-full bg-pass animate-pulse" aria-hidden="true" />
          )}
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link
              to="/"
              prefetch="intent"
              className="flex items-center gap-2.5 font-display font-bold text-lg tracking-tight text-ink hover:text-pass transition-colors"
            >
              <span
                className="h-2.5 w-2.5 rounded-full bg-pass shrink-0"
                aria-hidden="true"
              />
              <span>{profile.name}</span>
            </Link>

            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => (
                <NavLink
                  key={link.href}
                  to={link.href}
                  end={link.end}
                  prefetch="intent"
                  className={({ isActive, isPending }) =>
                    `px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive || isPending
                        ? "text-pass bg-pass/8"
                        : "text-muted-foreground hover:text-ink hover:bg-muted/70"
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}

              <div className="ml-3 pl-3 border-l border-border flex items-center gap-2">
                {profile.resumeUrl && (
                  <a
                    href={profile.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-white px-3 py-1.5 text-sm font-medium text-ink hover:bg-muted transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download résumé
                  </a>
                )}
                <Link
                  to="/#contact"
                  className="inline-flex min-h-9 items-center rounded-md bg-ink px-3.5 py-1.5 text-sm font-medium text-paper hover:bg-ink/90 transition-colors"
                >
                  Contact
                </Link>
              </div>
            </nav>

            <button
              type="button"
              className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-ink transition-colors"
              onClick={() => setMobileNav(!mobileNavOpen)}
              aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileNavOpen}
              aria-controls="mobile-primary-nav"
            >
              {mobileNavOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>

          {mobileNavOpen && (
            <nav
              id="mobile-primary-nav"
              aria-label="Mobile"
              className="md:hidden py-4 border-t border-border"
            >
              <div className="flex flex-col gap-1.5">
                {navLinks.map((link) => (
                  <NavLink
                    key={link.href}
                    to={link.href}
                    end={link.end}
                    className={({ isActive }) =>
                      `px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-pass/10 text-pass"
                          : "text-muted-foreground hover:bg-muted hover:text-ink"
                      }`
                    }
                    onClick={() => setMobileNav(false)}
                  >
                    {link.label}
                  </NavLink>
                ))}
                {profile.resumeUrl && (
                  <a
                    href={profile.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-white px-3 py-2.5 text-sm font-medium text-ink hover:bg-muted"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download résumé
                  </a>
                )}
                <Link
                  to="/#contact"
                  className="mt-1 inline-flex min-h-11 items-center justify-center rounded-md bg-ink px-3 py-2.5 text-sm font-medium text-paper hover:bg-ink/90"
                  onClick={() => setMobileNav(false)}
                >
                  Contact
                </Link>
              </div>
            </nav>
          )}
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-panel">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-ink">{profile.name}</p>
              <p className="text-xs text-muted-foreground">
                © {new Date().getFullYear()} {siteSettings.siteName || profile.name} · {profile.location}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {socials.map((social) => (
                <a
                  key={social.id}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-ink transition-colors"
                  aria-label={social.label}
                >
                  <SocialIcon icon={social.icon} className="h-4 w-4" />
                  <span>{social.label}</span>
                </a>
              ))}
              <Link
                to="/admin"
                className="text-xs text-muted-foreground/70 hover:text-ink transition-colors pl-2 border-l border-border"
              >
                Admin
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
