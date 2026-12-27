import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CheckCircle2, RotateCcw, Circle } from "lucide-react";

export interface SuiteCheck {
  id: string;
  target: string;
  label: string;
  detail: string;
  durationMs: number;
}

interface HeroTestRunProps {
  checks: SuiteCheck[];
  subjectName: string;
  availability: "available" | "busy";
}

let hasPlayedSuiteOnce = false;

export function HeroTestRun({ checks, subjectName, availability }: HeroTestRunProps) {
  const prefersReducedMotion = useReducedMotion();
  const [completedCount, setCompletedCount] = useState<number>(checks.length);
  const [runKey, setRunKey] = useState<number>(0);
  const [hasMounted, setHasMounted] = useState(false);

  // SSR starts fully resolved so initial HTML is complete.
  // Play the orchestrated suite animation once on first visit (or when Replay is clicked),
  // keeping repeat visits back to Overview instant.
  useEffect(() => {
    setHasMounted(true);
    if (prefersReducedMotion || (hasPlayedSuiteOnce && runKey === 0)) {
      setCompletedCount(checks.length);
      return;
    }

    hasPlayedSuiteOnce = true;
    setCompletedCount(0);
    const timers: ReturnType<typeof setTimeout>[] = [];
    checks.forEach((_, idx) => {
      const t = setTimeout(() => {
        setCompletedCount(idx + 1);
      }, 220 + idx * 240);
      timers.push(t);
    });

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [prefersReducedMotion, runKey, checks.length]);

  const allPassed = completedCount >= checks.length;
  const totalMs = checks.reduce((sum, c) => sum + c.durationMs, 0);

  const handleReplay = () => {
    if (prefersReducedMotion) return;
    setRunKey((k) => k + 1);
  };

  return (
    <div
      className="w-full max-w-full min-w-0 rounded-lg border border-border bg-panel overflow-hidden"
      aria-label="Portfolio verification suite summary"
    >
      {/* Suite top bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-terminal px-3 sm:px-4 py-2.5 sm:py-3 text-terminal-foreground">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full shrink-0 ${
              allPassed ? "bg-[#2EBFA4]" : "bg-warn"
            }`}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] sm:text-xs truncate">
            <span className="hidden sm:inline">suite: </span>
            {subjectName.toLowerCase().replace(/\s+/g, "-")}.portfolio
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <span className="font-mono text-[11px] text-terminal-foreground/75 whitespace-nowrap">
            {allPassed ? (
              <>
                {checks.length}/{checks.length}
                <span className="hidden sm:inline"> passed</span>
              </>
            ) : (
              `${completedCount}/${checks.length}`
            )}
          </span>
          {hasMounted && !prefersReducedMotion && (
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-7 min-w-7 items-center justify-center gap-1 rounded px-2 py-1 font-mono text-[11px] text-terminal-foreground/80 hover:text-terminal-foreground hover:bg-white/10 transition-colors"
              aria-label="Replay verification run"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          )}
        </div>
      </div>

      {/* Suite rows */}
      <ol className="divide-y divide-border/80 bg-panel" role="list">
        {checks.map((check, index) => {
          const isDone = index < completedCount;
          const isRunning = index === completedCount && !allPassed;

          return (
            <li key={check.id}>
              <a
                href={check.target}
                className="flex items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3.5 text-sm hover:bg-paper/60 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  {isDone ? (
                    <motion.span
                      key={`${runKey}-${check.id}-done`}
                      initial={prefersReducedMotion ? false : { scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.18 }}
                      className="text-pass shrink-0 mt-0.5 sm:mt-0"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    </motion.span>
                  ) : (
                    <Circle
                      className={`h-4 w-4 shrink-0 mt-0.5 sm:mt-0 ${
                        isRunning ? "text-warn" : "text-border"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2 min-w-0">
                      <span className="font-mono text-xs font-medium text-ink shrink-0">
                        {check.label}
                      </span>
                      <span className="text-[11px] sm:text-xs text-muted-foreground truncate block">
                        {check.detail}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 font-mono text-xs">
                  <span className="hidden sm:inline text-muted-foreground">
                    {isDone ? `${check.durationMs}ms` : "—"}
                  </span>
                  <span
                    className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] sm:text-[11px] font-medium ${
                      isDone
                        ? "bg-pass/10 text-pass"
                        : isRunning
                        ? "bg-warn/15 text-warn"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isDone ? "PASS" : isRunning ? "RUN" : "WAIT"}
                  </span>
                </div>
              </a>
            </li>
          );
        })}
      </ol>

      {/* Suite footer summary */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-border bg-paper/70 px-3 sm:px-4 py-2.5 sm:py-3 font-mono text-[11px] sm:text-xs">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className={allPassed ? "text-pass font-medium" : "text-warn font-medium"}>
            {allPassed ? "PASS" : "EXECUTING"}
          </span>
          <span className="text-muted-foreground">
            {checks.length} suites · 0 failed · {totalMs}ms
          </span>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 ${
            availability === "available" ? "text-pass" : "text-warn"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
              availability === "available" ? "bg-pass" : "bg-warn"
            }`}
            aria-hidden="true"
          />
          {availability === "available" ? "available_for_roles" : "currently_engaged"}
        </span>
      </div>
    </div>
  );
}
