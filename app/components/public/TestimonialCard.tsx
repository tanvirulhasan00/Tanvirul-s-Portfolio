import { useState } from "react";
import { BadgeCheck, Star } from "lucide-react";
import { SmartImage } from "~/components/ui/smart-image";
import type { Testimonial } from "~/types";

const COLLAPSE_CHAR_THRESHOLD = 210;

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

export function TestimonialCard({ item }: { item: Testimonial }) {
  const [expanded, setExpanded] = useState(false);
  const rating = Math.min(5, Math.max(1, Math.round(item.rating || 5)));
  const isLong = item.content.trim().length > COLLAPSE_CHAR_THRESHOLD;

  return (
    <blockquote className="group relative flex flex-col overflow-hidden rounded-xl border border-border/80 bg-paper/45 shadow-[0_1px_2px_rgba(20,32,43,0.04)] transition-all duration-200 hover:bg-panel hover:border-pass/45 hover:shadow-[0_10px_28px_-14px_rgba(20,32,43,0.12)]">
      {/* Delicate top emerald hairline */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-pass/75 via-pass/25 to-transparent"
      />

      <div className="flex flex-col p-5 sm:p-7">
        {/* Top row: star rating + subtle verified badge */}
        <div className="flex items-center justify-between gap-3">
          <div
            className="flex items-center gap-0.5"
            aria-label={`${rating} out of 5 stars`}
          >
            {[1, 2, 3, 4, 5].map((starIdx) => (
              <Star
                key={starIdx}
                className={`h-3.5 w-3.5 ${
                  starIdx <= rating
                    ? "text-warn fill-warn"
                    : "text-border fill-transparent"
                }`}
                aria-hidden="true"
              />
            ))}
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-pass/8 px-2.5 py-0.5 font-mono text-[10px] font-medium text-pass shrink-0">
            <BadgeCheck className="h-3 w-3" aria-hidden="true" />
            Verified
          </span>
        </div>

        {/* Editorial quote with thin emerald left rule + clean Read more toggle for long reviews */}
        <div className="mt-4 sm:mt-5 pl-4 border-l-2 border-pass/25 space-y-2">
          <p
            className={`text-sm sm:text-[15px] leading-relaxed text-ink/85 ${
              isLong && !expanded ? "line-clamp-5" : ""
            }`}
          >
            “{item.content}”
          </p>
          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              className="inline-flex items-center font-mono text-xs font-medium text-pass hover:text-ink transition-colors"
            >
              {expanded ? "Show less" : "Read more"}
            </button>
          )}
        </div>

        {/* Divider + author footer */}
        <footer className="mt-5 pt-4 border-t border-border/70 flex items-center gap-3.5">
          {item.avatarUrl ? (
            <SmartImage
              src={item.avatarUrl}
              alt={item.name}
              loading="lazy"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-full object-cover border border-border ring-2 ring-panel shrink-0"
            />
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-pass/10 ring-1 ring-pass/20 font-display text-sm font-bold text-pass shrink-0"
            >
              {getInitials(item.name)}
            </span>
          )}
          <div className="min-w-0">
            <p className="font-display text-sm sm:text-[15px] font-semibold text-ink leading-tight truncate">
              {item.name}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground truncate">
              <span>{item.role}</span>
              {item.company ? (
                <>
                  <span className="mx-1 text-border">·</span>
                  <span className="font-medium text-pass/90">{item.company}</span>
                </>
              ) : null}
            </p>
          </div>
        </footer>
      </div>
    </blockquote>
  );
}
