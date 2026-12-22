import { Link } from "react-router";
import { Download, MapPin } from "lucide-react";
import { SocialIcon } from "~/components/public/SocialIcon";
import { SmartImage } from "~/components/ui/smart-image";
import { resolvePostAuthor, type ResolvedBlogAuthor } from "~/lib/blog-author";

export { resolvePostAuthor, type ResolvedBlogAuthor };

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "TH"
  );
}

function AuthorAvatar({
  name,
  avatarUrl,
  size = "md",
}: {
  name: string;
  avatarUrl?: string;
  size?: "sm" | "md" | "lg";
}) {
  const dims =
    size === "sm"
      ? "h-8 w-8 text-xs rounded-md"
      : size === "lg"
      ? "h-16 w-16 text-lg rounded-lg"
      : "h-12 w-12 text-sm rounded-lg";

  if (avatarUrl) {
    return (
      <SmartImage
        src={avatarUrl}
        alt={name}
        loading="lazy"
        className={`${dims} object-cover border border-border shrink-0`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${dims} inline-flex items-center justify-center bg-ink font-display font-bold text-paper border border-border shrink-0`}
    >
      {getInitials(name)}
    </span>
  );
}

export function BlogAuthorByline({
  author,
  publishedAt,
  readTime,
}: {
  author: Pick<ResolvedBlogAuthor, "name" | "title" | "avatarUrl">;
  publishedAt: number;
  readTime: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <AuthorAvatar name={author.name} avatarUrl={author.avatarUrl} size="sm" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-ink leading-tight">{author.name}</p>
        {author.title && (
          <p className="text-xs text-muted-foreground leading-tight mt-0.5">{author.title}</p>
        )}
      </div>
      <div className="sm:ml-auto flex flex-wrap items-center gap-2.5 font-mono text-xs text-muted-foreground">
        <time dateTime={new Date(publishedAt).toISOString()}>
          {new Date(publishedAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </time>
        <span aria-hidden="true">·</span>
        <span>{readTime} min read</span>
      </div>
    </div>
  );
}

export function BlogAuthorSection({
  author,
  variant = "full",
}: {
  author: ResolvedBlogAuthor;
  variant?: "compact" | "full";
}) {
  const available = (author.availability ?? "available") === "available";

  if (variant === "compact") {
    return (
      <aside
        aria-label="About the author"
        className="rounded-lg border border-border bg-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <AuthorAvatar name={author.name} avatarUrl={author.avatarUrl} size="md" />
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-sm font-semibold text-ink">
                Written by {author.name}
              </p>
              {!author.isCustom && (
                <span
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                    available ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${available ? "bg-pass" : "bg-warn"}`}
                    aria-hidden="true"
                  />
                  {available ? "Available" : "Engaged"}
                </span>
              )}
            </div>
            {(author.title || author.summary) && (
              <p className="text-xs text-muted-foreground line-clamp-2 max-w-[60ch]">
                {author.title}
                {author.location ? ` · ${author.location}` : ""}
                {author.summary ? ` — ${author.summary}` : ""}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {author.socials.slice(0, 3).map((social) => (
            <a
              key={social.id}
              href={social.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-paper/60 text-muted-foreground hover:text-ink hover:border-pass/40 transition-colors"
              aria-label={`${author.name} on ${social.label}`}
            >
              <SocialIcon icon={social.icon} className="h-4 w-4" />
            </a>
          ))}
          <Link
            to="/#contact"
            className="inline-flex min-h-9 items-center rounded-md bg-ink px-3.5 py-1.5 text-xs font-semibold text-paper hover:bg-ink/90 transition-colors"
          >
            Contact
          </Link>
        </div>
      </aside>
    );
  }

  return (
    <section
      aria-labelledby="blog-author-heading"
      className="rounded-lg border border-border bg-panel p-6 sm:p-7"
    >
      <div className="flex flex-col sm:flex-row items-start gap-5">
        <AuthorAvatar name={author.name} avatarUrl={author.avatarUrl} size="lg" />

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] text-muted-foreground">
                {author.isCustom ? "Article author" : "Author"}
              </p>
              <h2
                id="blog-author-heading"
                className="font-display text-xl font-bold text-ink leading-snug"
              >
                {author.name}
              </h2>
              {author.title && <p className="text-sm font-medium text-pass">{author.title}</p>}
            </div>

            {!author.isCustom && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                  available
                    ? "border-pass/25 bg-pass/8 text-pass"
                    : "border-warn/30 bg-warn/10 text-warn"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${available ? "bg-pass" : "bg-warn"}`}
                  aria-hidden="true"
                />
                {available ? "Available for roles" : "Currently engaged"}
              </span>
            )}
          </div>

          {author.summary && (
            <p className="text-sm text-muted-foreground leading-relaxed max-w-[64ch]">
              {author.summary}
            </p>
          )}

          {!author.isCustom && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-border/80">
              {author.location && (
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {author.location}
                </span>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {author.socials.map((social) => (
                  <a
                    key={social.id}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-ink transition-colors"
                  >
                    <SocialIcon icon={social.icon} className="h-3.5 w-3.5" />
                    <span>{social.label}</span>
                  </a>
                ))}
              </div>

              <div className="sm:ml-auto flex flex-wrap items-center gap-2">
                {author.resumeUrl && (
                  <a
                    href={author.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-white px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Résumé
                  </a>
                )}
                <Link
                  to="/#contact"
                  className="inline-flex min-h-9 items-center rounded-md bg-ink px-3.5 py-1.5 text-xs font-semibold text-paper hover:bg-ink/90 transition-colors"
                >
                  Get in touch
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
