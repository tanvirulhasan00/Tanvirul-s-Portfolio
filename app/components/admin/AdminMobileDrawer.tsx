import { useCallback, useEffect, useRef, type ReactNode } from "react";

interface AdminMobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  id: string;
  children: ReactNode;
}

/**
 * Native top-layer modal <dialog> navigation drawer with CSS scroll-snap
 * swipe-to-dismiss, IntersectionObserver state sync, and scroll-driven
 * backdrop fade (with JS fallbacks) per Modern Web Guidance.
 */
export function AdminMobileDrawer({
  open,
  onOpenChange,
  id,
  children,
}: AdminMobileDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const isClosingRef = useRef(false);

  const slideClose = useCallback(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !dialog.open) return;

    if (!scroller) {
      dialog.close();
      onOpenChange(false);
      return;
    }

    isClosingRef.current = true;
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });

    // Safety fallback if IntersectionObserver doesn't fire (e.g. reduced motion / instant snap)
    window.setTimeout(() => {
      if (dialog.open && isClosingRef.current) {
        const sheet = sheetRef.current;
        if (!sheet || scroller.scrollLeft >= sheet.offsetWidth - 4) {
          dialog.close();
          isClosingRef.current = false;
          onOpenChange(false);
        }
      }
    }, 450);
  }, [onOpenChange]);

  // Open or close the modal dialog when `open` prop changes
  useEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!dialog || !scroller) return;

    let cancelled = false;

    if (open) {
      isClosingRef.current = false;
      if (!dialog.open) {
        dialog.showModal();

        const supportsInitialTarget =
          typeof CSS !== "undefined" &&
          typeof CSS.supports === "function" &&
          CSS.supports("scroll-initial-target", "nearest");

        if (!supportsInitialTarget) {
          scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (!cancelled && dialog.open) {
                scroller.scrollTo({ left: 0, behavior: "auto" });
              }
            });
          });
        } else {
          scroller.scrollTo({ left: 0, behavior: "auto" });
        }
      }
    } else if (dialog.open) {
      slideClose();
    }

    return () => {
      cancelled = true;
    };
  }, [open, slideClose]);

  // Observe sheet visibility to finalize close after swipe or programmatic close
  useEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    const sheet = sheetRef.current;
    if (!dialog || !scroller || !sheet) return;

    const visibleThreshold = Math.min(0.05, 1 / Math.max(320, window.innerWidth));
    let hasBeenVisible = false;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (!entry || !dialog.open) return;

        if (entry.intersectionRatio >= 0.95) {
          hasBeenVisible = true;
          isClosingRef.current = false;
        } else if (
          entry.intersectionRatio < visibleThreshold &&
          (hasBeenVisible || isClosingRef.current)
        ) {
          hasBeenVisible = false;
          isClosingRef.current = false;
          dialog.close();
          onOpenChange(false);
        }
      },
      { root: dialog, threshold: [visibleThreshold, 0.95] }
    );

    observer.observe(sheet);

    // Fallback for browsers without scroll-driven animations: drive --drawer-backdrop via scroll
    const supportsScrollTimeline =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline: scroll()");

    const onScroll = () => {
      if (!sheet.offsetWidth) return;
      const ratio = Math.max(0, Math.min(1, 1 - scroller.scrollLeft / sheet.offsetWidth));
      dialog.style.setProperty("--drawer-backdrop", String(ratio));
    };

    if (!supportsScrollTimeline) {
      scroller.addEventListener("scroll", onScroll, { passive: true });
    }

    // Intercept Escape key to slide closed smoothly
    const onCancel = (event: Event) => {
      if (event.cancelable) {
        event.preventDefault();
        slideClose();
      } else {
        onOpenChange(false);
      }
    };

    const onClose = () => {
      hasBeenVisible = false;
      isClosingRef.current = false;
      onOpenChange(false);
    };

    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onClose);

    return () => {
      observer.disconnect();
      if (!supportsScrollTimeline) {
        scroller.removeEventListener("scroll", onScroll);
      }
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onClose);
    };
  }, [onOpenChange, slideClose]);

  const handleDialogClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    const sheet = sheetRef.current;
    if (sheet && !sheet.contains(event.target as Node)) {
      slideClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-label="Admin navigation menu"
      onClick={handleDialogClick}
      className="admin-drawer lg:hidden"
    >
      <div ref={scrollerRef} className="admin-drawer-scroller">
        <aside ref={sheetRef} className="admin-drawer-sheet shadow-2xl">
          {children}
        </aside>
      </div>
    </dialog>
  );
}
