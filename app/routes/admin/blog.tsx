import { useEffect, useState } from "react";
import { Link } from "react-router";
import { firestoreService } from "~/lib/firestore";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import { SmartImage } from "~/components/ui/smart-image";
import { adminPath } from "~/lib/admin-path";
import type { BlogPost } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Blog Management — Admin Panel" }];
}

export async function clientLoader() {
  try {
    const posts = await firestoreService.blogPosts.listAll();
    return { posts, error: null as string | null };
  } catch (err) {
    return {
      posts: [] as BlogPost[],
      error: err instanceof Error ? err.message : "Failed to load blog posts.",
    };
  }
}
clientLoader.hydrate = true as const;

export default function AdminBlogPage({
  loaderData,
}: {
  loaderData?: { posts: BlogPost[]; error: string | null };
}) {
  const [posts, setPosts] = useState(loaderData?.posts || []);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (loaderData?.posts) setPosts(loaderData.posts);
  }, [loaderData?.posts]);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this blog post?")) return;
    try {
      setDeletingId(id);
      await firestoreService.blogPosts.delete(id);
      setPosts(posts.filter((p) => p.id !== id));
    } catch (err) {
      alert("Failed to delete post");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Blog Posts</h1>
          <p className="text-sm text-muted-foreground">Manage articles, case studies, and QA insights.</p>
        </div>
        <Link
          to={adminPath("blog/new")}
          className="inline-flex min-h-11 sm:min-h-10 items-center rounded-md bg-pass px-4 py-2 text-sm font-medium text-pass-foreground shadow hover:bg-pass/90 transition-colors"
        >
          New Post with AI
        </Link>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      {/* Mobile card list (< md) */}
      <div className="md:hidden space-y-3">
        {posts.length === 0 ? (
          <div className="rounded-xl border border-border bg-panel p-8 text-center text-sm text-muted-foreground">
            No blog posts found. Create your first one using AI assistant!
          </div>
        ) : (
          posts.map((post) => (
            <article
              key={post.id}
              className="rounded-xl border border-border bg-panel p-4 space-y-3 shadow-sm"
            >
              <div className="flex items-start gap-3">
                {post.coverImageUrl && (
                  <SmartImage
                    src={post.coverImageUrl}
                    alt={post.title}
                    loading="lazy"
                    className="h-14 w-20 rounded border border-border object-cover bg-paper shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-medium text-ink text-sm leading-snug line-clamp-2">
                      {post.title}
                    </h2>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        post.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"
                      }`}
                    >
                      {post.isPublished ? "Published" : "Draft"}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground font-mono truncate">/{post.slug}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(post.createdAt).toLocaleDateString()}
                    {post.tags?.length ? ` · ${post.tags.join(", ")}` : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-border/70">
                <Link
                  to={adminPath(`blog/${post.id}/edit`)}
                  className="flex-1 inline-flex min-h-10 items-center justify-center rounded-md border border-border bg-panel px-3 py-2 text-xs font-medium text-ink hover:bg-muted"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(post.id)}
                  disabled={deletingId === post.id}
                  className="flex-1 inline-flex min-h-10 items-center justify-center rounded-md border border-signal/30 bg-panel px-3 py-2 text-xs font-medium text-signal hover:bg-signal/10 disabled:opacity-50"
                >
                  {deletingId === post.id ? "Deleting..." : "Delete"}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {/* Desktop table (md+) */}
      <div className="hidden md:block rounded-xl border border-border bg-panel shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-paper/50 text-xs font-semibold text-muted-foreground">
              <th className="p-4">Title</th>
              <th className="p-4">Tags</th>
              <th className="p-4">Status</th>
              <th className="p-4">Date</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-sm">
            {posts.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted-foreground">
                  No blog posts found. Create your first one using AI assistant!
                </td>
              </tr>
            ) : (
              posts.map((post) => (
                <tr key={post.id} className="hover:bg-paper/20 transition-colors">
                  <td className="p-4 font-medium text-ink">
                    <div className="flex items-center gap-3">
                      {post.coverImageUrl && (
                        <SmartImage
                          src={post.coverImageUrl}
                          alt={post.title}
                          loading="lazy"
                          className="h-10 w-16 rounded border border-border object-cover bg-paper shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="line-clamp-1">{post.title}</div>
                        <div className="text-xs text-muted-foreground font-mono">/{post.slug}</div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-ink/80">{post.tags?.length ? post.tags.join(", ") : "—"}</td>
                  <td className="p-4">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        post.isPublished ? "bg-pass/10 text-pass" : "bg-warn/10 text-warn"
                      }`}
                    >
                      {post.isPublished ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="p-4 text-xs text-muted-foreground font-mono">
                    {new Date(post.createdAt).toLocaleDateString()}
                  </td>
                  <td className="p-4 text-right whitespace-nowrap space-x-2">
                    <Link
                      to={adminPath(`blog/${post.id}/edit`)}
                      className="inline-flex items-center rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(post.id)}
                      disabled={deletingId === post.id}
                      className="inline-flex items-center rounded-md border border-signal/30 bg-panel px-3 py-1.5 text-xs font-medium text-signal hover:bg-signal/10 disabled:opacity-50"
                    >
                      {deletingId === post.id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
