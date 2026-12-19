export function AdminHydrateFallback() {
  return (
    <div className="space-y-4 max-w-4xl animate-pulse" aria-busy="true" aria-label="Loading admin data">
      <div className="h-7 w-48 rounded bg-border/60" />
      <div className="h-4 w-72 rounded bg-border/40" />
      <div className="rounded-lg border border-border bg-panel p-6 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-10 rounded bg-border/40" />
          <div className="h-10 rounded bg-border/40" />
        </div>
        <div className="h-24 rounded bg-border/40" />
      </div>
    </div>
  );
}
