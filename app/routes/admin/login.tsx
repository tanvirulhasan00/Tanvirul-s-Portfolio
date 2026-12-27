import { useState } from "react";
import { Link, type MetaFunction } from "react-router";
import { signInWithEmailAndPassword } from "firebase/auth";
import { Eye, EyeOff, Loader2, AlertCircle } from "lucide-react";
import { getFirebaseAuth } from "~/lib/firebase/client";
import { ADMIN_BASE_PATH } from "~/lib/admin-path";
import { ThemeToggle } from "~/components/ui/theme-toggle";

export const meta: MetaFunction = () => [
  { title: "Admin Sign In — Tanvirul Hasan" },
  { name: "description", content: "Sign in to the portfolio admin panel." },
  { name: "robots", content: "noindex, nofollow" },
];

export function headers() {
  return {
    "X-Robots-Tag": "noindex, nofollow",
  };
}

function formatAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "Invalid email or password. Check the account created in Firebase Authentication.";
  }
  if (code === "auth/operation-not-allowed") {
    return "Email/Password sign-in is disabled. Enable it in Firebase Console → Authentication → Sign-in method.";
  }
  if (code === "auth/too-many-requests") {
    return "Too many failed attempts. Wait a moment and try again.";
  }
  if (code === "auth/network-request-failed") {
    return "Network error reaching Firebase Auth. Check your internet connection.";
  }
  return err instanceof Error ? err.message : "Failed to sign in";
}

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const auth = getFirebaseAuth();
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
      const idToken = await userCredential.user.getIdToken(true);

      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Authentication failed (${res.status})`);
      }

      // Full navigation ensures the newly set HTTP-only __session cookie is sent cleanly to the admin loader
      window.location.assign(ADMIN_BASE_PATH);
    } catch (err) {
      console.error("Admin login failed:", err);
      setError(formatAuthError(err));
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper text-ink flex items-center justify-center px-4 py-12 relative">
      <div className="fixed top-4 right-4 z-10">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md rounded-lg border border-border bg-panel p-6 sm:p-8">
        <div className="mb-6 space-y-1">
          <div className="flex items-center gap-2 font-mono text-xs text-pass">
            <span className="h-2 w-2 rounded-full bg-pass" aria-hidden="true" />
            admin.auth
          </div>
          <h1 className="font-display text-2xl font-bold text-ink">Admin sign in</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with your Firebase Authentication administrator account.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2 rounded-md border border-signal/30 bg-signal/8 p-3 text-sm text-signal"
          >
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="field-control w-full min-h-11 rounded-md border border-input bg-panel px-3.5 py-2 text-ink"
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="admin-password" className="block text-sm font-medium text-ink">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-pressed={showPassword}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-ink"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Hide
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Show
                  </>
                )}
              </button>
            </div>
            <input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="field-control w-full min-h-11 rounded-md border border-input bg-panel px-3.5 py-2 text-ink"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-md bg-ink text-paper py-2.5 px-4 text-sm font-semibold hover:bg-ink/90 transition-colors disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-border">
          <Link to="/" className="text-sm text-muted-foreground hover:text-ink">
            Return to portfolio
          </Link>
        </div>
      </div>
    </main>
  );
}
