import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { Provider } from "react-redux";
import { store } from "~/store";
import { Toaster } from "~/components/ui/toast";

export const links: Route.LinksFunction = () => [
  { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
  { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
  { rel: "icon", href: "/favicon.ico", sizes: "any" },
  { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
  { rel: "manifest", href: "/manifest.webmanifest" },
  {
    rel: "alternate",
    type: "application/rss+xml",
    title: "Tanvirul Hasan — Software QA & Engineering Blog",
    href: "/rss.xml",
  },
  { rel: "sitemap", type: "application/xml", title: "Sitemap", href: "/sitemap.xml" },
];

export const meta: Route.MetaFunction = () => [
  { title: "Tanvirul Hasan — Software Quality Assurance (SQA) Engineer" },
  {
    name: "description",
    content:
      "Tanvirul Hasan — Software Quality Assurance (SQA) Engineer. Manual & automated testing, Selenium, Postman API verification, Jira, TestRail, and web apps.",
  },
  {
    name: "keywords",
    content:
      "Tanvirul Hasan, Software Quality Assurance Engineer, SQA Engineer, QA Automation Engineer, Manual Testing, Automated Testing, Selenium, Postman, API Testing, Jira, TestRail, Regression Testing, Full-Stack Web Developer",
  },
  { name: "author", content: "Tanvirul Hasan" },
  { name: "robots", content: "index, follow, max-image-preview:large" },
];

const COLOR_SCHEME_INIT_SCRIPT =
  'try{var s=localStorage.getItem("color-scheme");var m=document.querySelector(\'meta[name="color-scheme"]\');var t=document.querySelector(\'meta[name="theme-color"]\');if(s==="light"||s==="dark"){document.documentElement.dataset.colorScheme=s;if(m)m.setAttribute("content",s);if(t)t.setAttribute("content",s==="dark"?"#0B1218":"#EEF2F4");}else if(t&&window.matchMedia("(prefers-color-scheme: dark)").matches){t.setAttribute("content","#0B1218");}}catch(e){}';

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <meta name="theme-color" content="#EEF2F4" />
        <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_INIT_SCRIPT }} />
        <Meta />
        <Links />
      </head>
      <body className="min-h-full bg-paper text-ink antialiased">
        <Provider store={store}>
          <Toaster>{children}</Toaster>
        </Provider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let code = "500";
  let title = "Something went wrong";
  let details = "An unexpected error occurred while rendering this page.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    code = String(error.status);
    title = error.status === 404 ? "Page not found" : error.statusText || "Request error";
    details =
      error.status === 404
        ? "The page or case file you requested does not exist or is no longer published."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="min-h-screen bg-paper text-ink flex items-center px-6 py-20">
      <div className="max-w-xl mx-auto w-full rounded-lg border border-border bg-panel p-8">
        <p className="font-mono text-xs text-signal mb-2">EXIT {code}</p>
        <h1 className="font-display text-3xl font-bold text-ink">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{details}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/"
            className="inline-flex items-center rounded-md bg-ink px-4 py-2.5 text-sm font-medium text-paper hover:bg-ink/90 transition-colors"
          >
            Return to portfolio
          </Link>
          <Link
            to="/work"
            className="inline-flex items-center rounded-md border border-border px-4 py-2.5 text-sm font-medium text-ink hover:bg-muted transition-colors"
          >
            Browse case files
          </Link>
        </div>
        {stack && (
          <pre className="mt-6 w-full p-4 overflow-x-auto rounded bg-ink text-paper text-xs font-mono">
            <code>{stack}</code>
          </pre>
        )}
      </div>
    </main>
  );
}
