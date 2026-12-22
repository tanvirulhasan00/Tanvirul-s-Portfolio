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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">Blog Posts</h1>
          <p className="text-sm text-ink/60">Manage articles, case studies, and QA insights.</p>
        </div>
        <Link
          to={adminPath("blog/new")}
          className="inline-flex items-center rounded-md bg-pass px-4 py-2 text-sm font-medium text-white shadow hover:bg-pass/90"
        >
          New Post with AI
        </Link>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <div className="rounded-xl border border-border bg-panel shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-paper/50 text-xs font-semibold text-ink/70">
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
                <td colSpan={5} className="p-8 text-center text-ink/50">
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
                        <div className="text-xs text-ink/50 font-mono">/{post.slug}</div>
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
                  <td className="p-4 text-xs text-ink/60 font-mono">
                    {new Date(post.createdAt).toLocaleDateString()}
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <Link
                      to={adminPath(`blog/${post.id}/edit`)}
                      className="text-pass hover:underline font-medium text-xs"
                    >
                      Edit
                    </Link>
                    <button
                      onClick={() => handleDelete(post.id)}
                      disabled={deletingId === post.id}
                      className="text-signal hover:underline font-medium text-xs disabled:opacity-50"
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
