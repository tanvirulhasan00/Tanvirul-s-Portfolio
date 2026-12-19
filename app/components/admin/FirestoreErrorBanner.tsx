import { AlertCircle, ExternalLink } from "lucide-react";

interface FirestoreErrorBannerProps {
  error?: string | null;
}

export function FirestoreErrorBanner({ error }: FirestoreErrorBannerProps) {
  if (!error) return null;

  const isMissingDb = /not[-_\s]?found|does not exist|database/i.test(error);
  const isOffline = /offline|timed out/i.test(error);
  const isPermission = /permission|insufficient|unauthorized/i.test(error);

  return (
    <div
      role="alert"
      className="rounded-lg border border-signal/35 bg-signal/8 p-4 text-sm text-ink space-y-2"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-4 w-4 text-signal mt-0.5 shrink-0" aria-hidden="true" />
        <div className="space-y-1 min-w-0">
          <p className="font-semibold text-signal">
            {isMissingDb
              ? "Cloud Firestore database is not created yet"
              : isPermission
              ? "Firestore security rules blocked this request"
              : isOffline
              ? "Firestore did not respond (database may not exist yet or network blocked)"
              : "Could not connect to Cloud Firestore"}
          </p>
          <p className="text-xs text-ink/80 break-words font-mono">{error}</p>
          {(isMissingDb || isOffline) && (
            <p className="text-xs text-ink/80 pt-1">
              In Firebase Console, create the free Spark-plan Standard Firestore database with ID{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono">(default)</code> (or set{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono">
                VITE_FIREBASE_DATABASE_ID
              </code>{" "}
              in <code className="rounded bg-white px-1 py-0.5 font-mono">.env</code> if you used a
              custom database name), then publish{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono">firestore.rules</code>.
            </p>
          )}
          {isPermission && (
            <p className="text-xs text-ink/80 pt-1">
              Publish the updated{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono">firestore.rules</code> in
              Firebase Console → Firestore → Rules, and ensure you are signed in with your admin
              account.
            </p>
          )}
        </div>
      </div>
      <div className="pl-6">
        <a
          href="https://console.firebase.google.com/project/portfoliodb-310a7/firestore/databases/tanviruldb/rules"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-pass hover:underline"
        >
          Open Firebase Console (portfoliodb-310a7 / tanviruldb)
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
