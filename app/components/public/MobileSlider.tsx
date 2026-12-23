import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface MobileSliderProps {
  children: ReactNode;
  label: string;
  /** Tailwind classes applied on md+ viewports to restore the exact desktop layout */
  desktopClassName: string;
  /** Optional extra classes on each slide wrapper (e.g. "md:mb-6 md:break-inside-avoid") */
  itemClassName?: string;
  /** Cross-axis alignment on mobile flex track: "start" prevents short cards from stretching to match a tall card */
  align?: "start" | "stretch";
}

/**
 * Editorial mobile touch slider (< md) with native scroll-snap, active-slide
 * depth emphasis, continuous progress hairline, clickable segment track, and
 * a segmented prev/next control pill. Renders the exact desktop layout on md+.
 */
export function MobileSlider({
  children,
  label,
  desktopClassName,
  itemClassName = "",
  align = "stretch",
}: MobileSliderProps) {
  const items = Children.toArray(children);
  const count = items.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);

  const syncActiveIndex = useCallback(() => {
    const track = trackRef.current;
    if (!track || count <= 1) return;

    const slideEls = Array.from(track.children) as HTMLElement[];
    if (slideEls.length === 0) return;

    const trackLeft = track.scrollLeft;
    if (trackLeft > 8) setHasInteracted(true);

    const maxScroll = track.scrollWidth - track.clientWidth;
    if (maxScroll > 0 && trackLeft >= maxScroll - 8) {
      setActiveIndex(slideEls.length - 1);
      return;
    }

    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < slideEls.length; i++) {
      const dist = Math.abs(slideEls[i].offsetLeft - slideEls[0].offsetLeft - trackLeft);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }
    setActiveIndex(closestIdx);
  }, [count]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || count <= 1) return;

    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncActiveIndex);
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(rafId);
    };
  }, [count, syncActiveIndex]);

  const scrollToSlide = (targetIdx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = Math.max(0, Math.min(count - 1, targetIdx));
    const slideEls = Array.from(track.children) as HTMLElement[];
    const el = slideEls[clamped];
    if (!el) return;

    setHasInteracted(true);
    const offset = el.offsetLeft - (slideEls[0]?.offsetLeft ?? 0);
    track.scrollTo({ left: offset, behavior: "smooth" });
    setActiveIndex(clamped);
  };

  const isScrollableOnMobile = count > 1;
  const progressPct = count > 0 ? ((activeIndex + 1) / count) * 100 : 100;

  return (
    <div className="min-w-0 w-full">
      <div className="relative">
        <div
          ref={trackRef}
          role={isScrollableOnMobile ? "region" : undefined}
          aria-roledescription={isScrollableOnMobile ? "carousel" : undefined}
          aria-label={isScrollableOnMobile ? label : undefined}
          className={
            isScrollableOnMobile
              ? `flex ${align === "start" ? "items-start" : "items-stretch"} gap-3.5 overflow-x-auto snap-x snap-mandatory scroll-smooth scroll-px-4 -mx-4 px-4 pb-3 no-scrollbar md:mx-0 md:px-0 md:pb-0 md:overflow-visible md:snap-none ${desktopClassName}`
              : desktopClassName
          }
        >
          {items.map((child, idx) => {
            const isActive = idx === activeIndex;
            return (
              <div
                key={idx}
                className={
                  isScrollableOnMobile
                    ? `w-[88%] sm:w-[78%] shrink-0 snap-start min-w-0 transition-all duration-300 ease-out md:w-auto md:shrink md:opacity-100 md:scale-100 ${
                        isActive ? "opacity-100 scale-100" : "opacity-75 scale-[0.985]"
                      } ${itemClassName}`
                    : `min-w-0 ${itemClassName}`
                }
              >
                {child}
              </div>
            );
          })}
        </div>
      </div>

      {isScrollableOnMobile && (
        <div className="mt-3 space-y-3 md:hidden">
          {/* Continuous editorial progress hairline */}
          <div className="h-[2px] w-full rounded-full bg-border/70 overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full bg-gradient-to-r from-pass/80 to-pass transition-[width] duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Balanced editorial control bar */}
          <div className="flex items-center justify-between gap-3">
            {/* Left: formatted index counter + subtle swipe cue */}
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-mono text-xs tabular-nums">
                <span className="font-semibold text-ink">
                  {String(activeIndex + 1).padStart(2, "0")}
                </span>
                <span className="mx-1 text-border">/</span>
                <span className="text-muted-foreground">
                  {String(count).padStart(2, "0")}
                </span>
              </span>
              {!hasInteracted && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-pass/85">
                  <span className="h-1 w-1 rounded-full bg-pass animate-pulse" aria-hidden="true" />
                  Swipe
                </span>
              )}
            </div>

            {/* Center: minimalist clickable dash rail */}
            <div
              className="flex items-center gap-1"
              role="tablist"
              aria-label={`${label} slides`}
            >
              {items.map((_, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Go to slide ${idx + 1} of ${count}`}
                    onClick={() => scrollToSlide(idx)}
                    className="py-2 px-0.5 focus-visible:outline-none"
                  >
                    <span
                      className={`block h-1 rounded-full transition-all duration-200 ${
                        active ? "w-5 bg-pass" : "w-2 bg-border hover:bg-ink/35"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Right: unified segmented prev/next pill */}
            <div className="inline-flex items-center rounded-full border border-border/90 bg-panel p-0.5 shadow-[0_1px_2px_rgba(20,32,43,0.05)] shrink-0">
              <button
                type="button"
                onClick={() => scrollToSlide(activeIndex - 1)}
                disabled={activeIndex <= 0}
                aria-label={`Previous ${label}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink hover:bg-paper hover:text-pass disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="h-3.5 w-px bg-border/80" aria-hidden="true" />
              <button
                type="button"
                onClick={() => scrollToSlide(activeIndex + 1)}
                disabled={activeIndex >= count - 1}
                aria-label={`Next ${label}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink hover:bg-paper hover:text-pass disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
