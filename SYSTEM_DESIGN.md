# Tanvirul Hasan — Portfolio System Design

**Subject:** Tanvirul Hasan, Software Quality Assurance Engineer (also builds front-end/back-end)
**Audience:** Recruiters, hiring managers, clients evaluating QA + development work
**Primary job of the site:** Prove competence fast — the portfolio itself is the strongest test artifact.
**Status:** Plan for approval. Nothing is scaffolded yet. Every piece of content below will be editable in the admin panel; the current CV is only the seed data.

---

## 1. Design direction — "A resolved test run"

Your subject matter is your unfair advantage: most portfolios are generic dark templates. Yours is authored by a QA engineer, so the site should feel like **evidence from a passing test run** — precise, logged, verifiable — without dressing every label in tech jargon.

### The one bold move (hero)

The hero is a short, orchestrated "suite run" on page load: a few test lines execute and resolve to **passed** — `summary`, `experience`, `skills`, `projects` — ending on your name, title, and current role. It is the only auto-playing animation on the site; everything after it is quiet. This is memorable because no other portfolio in your hiring pool opens this way, and it demonstrates Motion + React competence in the first three seconds.

### Palette (traffic-light semantics, from your own CV)

Your CV already uses a signal red timeline. We evolve that into a disciplined system instead of copying a fashionable template palette:

| Token | Hex | Role |
|---|---|---|
| Ink | `#14202B` | Primary text, dark surfaces (deep slate-navy, not pure black) |
| Paper | `#EEF2F4` | Cool light background |
| Panel | `#FFFFFF` | Cards/panels on Paper |
| Signal red | `#C81E3A` | Defects, alerts, the one accent — used sparingly |
| Pass green | `#0E7C66` | `passed` states, availability, success only |
| Amber | `#D97706` | Warnings, pending states only |

Red and green are never decorative gradients — they mean *failed/warning* and *passed*, which makes the color system carry information.

### Typography

- **Display:** Space Grotesk — technical, distinctive letterforms for your name and headings
- **Body:** Manrope — clean, highly legible at small sizes
- **Data only:** JetBrains Mono, used *only* where real test-run data appears (test IDs, status, timestamps in the hero run and project case pages) — not as decoration on every label

### Layout

Left-aligned throughout. A slim top bar (name, section links, "Download résumé", contact button). Hero: name/title left, the test-run panel right — on mobile they stack. Below the hero, sections read top-to-bottom like a test report: summary → coverage (skills) → executed work (experience) → case files (projects) → blog → education → contact. No identical card grid repeated section after section; each section has its own structure suited to its content.

### Deliberately avoided (generic portfolio defaults)

- Near-black background + one neon accent
- Warm cream + serif + terracotta (also: reads as an AI tell)
- Identical rounded cards with soft shadows everywhere
- Tracked-out ALL-CAPS eyebrow labels above every heading, arrows appended to every link
- Fade-up-on-scroll animations on every section

### Quality floor (non-negotiable)

Responsive to mobile, visible keyboard focus, `prefers-reduced-motion` respected (hero run becomes instant), WCAG AA contrast, real alt text from admin.

---

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **React Router 7** (framework mode, SSR) | Loaders/actions give server-rendered SEO + a server side for contact form and admin guard |
| Styling | **Tailwind CSS v4** (CSS-first `@theme`) | Design tokens above become theme tokens |
| Components | **shadcn/ui** (Radix-based) | Admin forms/tables/dialogs + client primitives, fully owned code |
| Motion | **Motion** (`motion` package, React) | The hero test-run sequence, page transitions, drawer/dialog motion |
| Backend | **Firebase** — Firestore (content + messages), Storage (images/résumé), Auth (admin only) | Your existing project `portfoliodb-310a7` |
| Analytics | Firebase Analytics (already in your config) | Page views; dashboard shows basic counts |
| State | **Redux Toolkit only where it earns its place** (see §5) | Server data stays in RR7 loaders; Redux holds UI/editor state |
| Forms/validation | React Hook Form + Zod | Shared schemas between client forms and admin CRUD |
| Language | TypeScript everywhere | Type-safe data model shared by loaders, admin, rules generation |

**Hosting recommendation:** RR7 framework mode with SSR on **Firebase App Hosting** (keeps everything in one vendor) or Vercel (you already publish `tanvirulhasan.vercel.app`). Plain Firebase Hosting cannot run the SSR server. Decision needed from you — see §9.

---

## 3. Firestore data model

Everything on the public site comes from these collections. Nothing (except code) is hard-coded.

| Collection | Key fields | Notes |
|---|---|---|
| `profile/main` (singleton) | name, title, summary, photoURL, résuméURL, email, phone, location, availability (`available` / `busy`), yearsExperience | Phone has a *show/hide* flag; default hidden — contact form instead |
| `site/main` (singleton) | SEO title/description, maintenance mode, social image URL | Edited in Admin → Settings |
| `socials` | platform, label, URL, icon, order, isPublished | LinkedIn, GitHub from CV + anything added later |
| `skillGroups` | title, order, isPublished | e.g. "Software Quality Assurance", "Tools" |
| `skills` | groupId, name, level (1–5, internal), order, isPublished | Grouped as in your CV; rendered as a coverage matrix |
| `experiences` | company, role, location, startDate, endDate (null = present), description[], companyURL, order, isPublished | Seeded: Unisoft Business Solution |
| `educations` | institution, degree, field, result, startYear, endYear, institutionURL, order, isPublished | Seeded: IUB, BSc Computer Science |
| `projects` | slug, title, type (test-project / app / other), date range, role, overview, testApproach[], outcome, techStack[], coverImageURL, gallery[], liveURL, repoURL, order, isPublished | The two OneDrive links from your CV become the first two entries |
| `testimonials` (optional v1) | quote, authorName, authorRole, order, isPublished | Include the module; add entries only when you have them |
| `blogPosts` | slug, title, excerpt, content (HTML/MDX), coverImageURL, tags[], readTime, publishedAt, authorId, isPublished, seoTitle, seoDescription | Author writes or uses AI assist; content stored as MDX |
| `messages` | name, email, subject, message, read, archived, createdAt | Written by the public contact form; read only in admin |
| `admins/{uid}` | email, role | Allowlist; only this uid can write anything |

Every content doc also carries `createdAt` / `updatedAt` (server timestamps) and `isPublished`. Public queries filter `isPublished == true`, ordered by `order`.

### Images & files
Project covers/gallery, profile photo, and résumé upload to **Firebase Storage** from the admin panel (with client-side compression and progress). URLs are stored on the docs above — replacing an image is a re-upload, not a code change.

### Security rules (the important part)
- Public: read published docs; create `messages` only (validated shape, size-limited); upload nothing.
- Admin (uid in `admins` allowlist): full read/write, including drafts and messages.
- Everyone else: denied. Rules are version-controlled in the repo (`firestore.rules`) and deployed with `firebase deploy --only firestore:rules,storage`.

### Config hygiene
Your `firebase_credential.txt` moves to `.env` (`VITE_FIREBASE_API_KEY`, …) and is **deleted from disk never committed**. Web API keys are not secrets, but restrict the key by HTTP referrer in Google Cloud, and keep the Firebase **Admin SDK service account server-only** (no `VITE_` prefix, never shipped to the browser).

---

## 4. Routes

### Public site (SSR loaders fetch published content once per request)

```
/                     Home — hero run, summary, skills coverage, experience,
                      projects grid, blog listing, education, testimonials,
                      contact form
/blog                 Blog index (all published posts)
/blog/$slug            Blog post — rendered from MDX content
/work/:slug           Project case file — overview, what was tested/built,
                      approach, outcome, gallery, links
                      (also gives recruiters a shareable link per project)
```

Single-page home keeps it fast; `/work/:slug` exists because "show me your test work" deserves a real page, not a modal.

### Admin panel (protected layout — loader verifies the Firebase session cookie server-side)

```
/admin/login          Email + password (no public sign-up, ever)
/admin                 Dashboard: published counts, unread messages, quick add
/admin/profile         Profile + photo + résumé upload
/admin/socials         Social links CRUD + ordering
/admin/skills          Skill groups, then skills inside each group
/admin/experience      Experience CRUD
/admin/education       Education CRUD
/admin/projects        Project list, new/edit (cover + gallery upload)
/admin/testimonials    Testimonials CRUD
/admin/blog             Blog posts list + AI generation panel
/admin/blog/new         New post (blank or AI-assisted)
/admin/blog/$id/edit    Edit post (MDX editor + AI rewrite tools)
/admin/messages        Inbox: read/unread, archive, delete
/admin/settings        Site/SEO settings, maintenance mode
```

Admin UX: data tables with edit dialogs/drawers (shadcn), Zod-validated forms, toasts confirming the exact action ("Project published"), empty states that offer the first action. The public site reflects edits immediately via loader revalidation.

---

## 5. AI-written blog feature

Every blog post lives in `blogPosts` and renders client-side from MDX content (stored as a string field). Two authoring modes:

**Draft manually** — write the title, excerpt, tags, cover image, and MDX body directly in `/admin/blog/new`. Publish when ready; `publishedAt` sets itself to `new Date()` on first publish.

**AI-assisted draft** — in the same editor, a dedicated panel lets you:
- Generate a full draft from a topic or outline (title + excerpt + body + tags + readTime)
- Rewrite selected paragraphs (shorter, more professional, more technical)
- Fix grammar/spelling inline
- Auto-generate an excerpt from the body

The AI draft is generated client-side from your Firebase config keys? No — the LLM call happens in a server function (RR7 server route) so your API key never reaches the browser. The admin reviews, edits, and publishes the draft like any post.

Blog appears on the home as a short "blog" section (latest 3 posts with title/excerpt/date), plus full listing at `/blog` and individual posts at `/blog/:slug`. SEO meta per post (`seoTitle`, `seoDescription`) from admin.

## 6. State strategy — Redux only where needed

React Router loaders own **server state** (Firestore content). Redux Toolkit owns only **client UI state**:

- `auth` slice — current admin user, session status (mirrors Firebase Auth listener)
- `adminEditor` slice — in-progress draft while editing, unsaved-changes warning
- `ui` slice — theme preference, mobile nav, toast queue

Admin lists subscribe to Firestore in real time (instant CRUD feedback while editing); the public site uses SSR loaders (SEO + speed). No Redux for fetched content — that would fight the framework.

---

## 6. Project structure

```
app/
  routes.ts                  route table (public + admin)
  routes/                    home.tsx, blog.tsx, blog.$slug.tsx, work.$slug.tsx, admin.*.tsx
  lib/firebase/              client config, admin guard, queries
  lib/validation/            shared Zod schemas (contact, project, …)
  store/                     Redux slices (auth, adminEditor, ui)
  components/ui/             shadcn components
  components/site/           hero run, coverage matrix, case files, contact
  components/admin/          tables, editors, uploaders
  styles/app.css             Tailwind v4 theme tokens (§1 palette/type)
seed/                        seed script — imports your CV into Firestore once
firestore.rules  storage.rules
.env.example               every variable documented, no values
```

---

## 7. Build phases

| Phase | Deliverable |
|---|---|
| **0. Foundation** | RR7 + Tailwind v4 + shadcn + Motion scaffold, env setup, design tokens, Firebase project wiring |
| **1. Data** | Firestore schema, security rules, seed script from your CV (profile, skills, Unisoft, IUB, two projects) |
| **2. Public site** | Hero test-run, all home sections, `/blog`, `/blog/:slug`, `/work/:slug`, contact form → `messages`, SEO/meta |
| **3. Admin** | Login + guard, dashboard, full CRUD for every collection, blog editor + AI-assist, Storage uploads, messages inbox |
| **4. Hardening** | Responsive/a11y pass, reduced-motion, error/empty states, Vitest unit + Playwright smoke tests (public load, contact validation, admin guard) — dogfooding your own craft |
| **5. Launch** | Deploy (App Hosting or Vercel), custom domain if wanted, rules deployed, analytics verified |

---

## 8. Seed content from your CV (initial data, all editable after)

Profile/summary, location (Savar, Dhaka), skills in your six groups (SQA, Development, Languages, Frameworks, Tools, Databases), English + Bangla, Unisoft experience since June 02, IUB BSc 2015–2020, projects "Test Case — Tanvirul's Portfolio" and "Some Test — Ostad app", LinkedIn/GitHub profiles. Phone number stored but hidden by default.

## 9. Decisions I need from you

1. **Hosting:** Firebase App Hosting (all-in-one) or Vercel SSR? *(My pick: Firebase App Hosting — one vendor,your config already points there.)*
2. **Case pages:** approve `/work/:slug`, or keep everything on one page?
3. **Admin identity:** the email you'll log in with (creates the single Firebase Auth user + allowlist).
4. **Phone visibility:** hidden behind the contact form (recommended) or shown publicly?
5. **Photo:** use the CV headshot as the profile photo, or a different one?
6. **AI provider:** which LLM powers the AI-written blog drafts? *(Needs an API key — Anthropic Claude is my pick, but you may prefer another.)*

Approve (or amend) this plan and I'll start Phase 0.
