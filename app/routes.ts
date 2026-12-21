import {
  type RouteConfig,
  route,
  index,
  layout,
} from "@react-router/dev/routes";

export default [
  // Public routes with public layout
  layout("routes/public/layout.tsx", [
    index("routes/public/home.tsx"),
    route("blog", "routes/public/blog.tsx"),
    route("blog/:slug", "routes/public/blog.$slug.tsx"),
    route("work", "routes/public/work.tsx"),
    route("work/:slug", "routes/public/work.$slug.tsx"),
  ]),

  // Admin routes with admin layout (protected, obscured path)
  route("ctrl-5ad0-9x2m", "routes/admin/layout.tsx", [
    index("routes/admin/dashboard.tsx"),
    route("profile", "routes/admin/profile.tsx"),
    route("socials", "routes/admin/socials.tsx"),
    route("skills", "routes/admin/skills.tsx"),
    route("experience", "routes/admin/experience.tsx"),
    route("education", "routes/admin/education.tsx"),
    route("projects", "routes/admin/projects.tsx"),
    route("testimonials", "routes/admin/testimonials.tsx"),
    route("blog", "routes/admin/blog.tsx"),
    route("blog/new", "routes/admin/blog.new.tsx"),
    route("blog/:id/edit", "routes/admin/blog.$id.edit.tsx"),
    route("messages", "routes/admin/messages.tsx"),
    route("settings", "routes/admin/settings.tsx"),
  ]),
  route("ctrl-5ad0-9x2m/login", "routes/admin/login.tsx"),

  // SEO resource routes (dynamic from Firestore)
  route("robots.txt", "routes/seo/robots.txt.tsx"),
  route("sitemap.xml", "routes/seo/sitemap.xml.tsx"),
  route("rss.xml", "routes/seo/rss.xml.tsx"),

  // API routes (server-side only)
  route("api/ai-assist", "routes/api/ai-assist.tsx"),
  route("api/auth/login", "routes/api/auth.login.tsx"),
  route("api/auth/logout", "routes/api/auth.logout.tsx"),
  route("api/auth/session", "routes/api/auth.session.tsx"),
  route("api/cache/revalidate", "routes/api/cache.revalidate.tsx"),
] satisfies RouteConfig;