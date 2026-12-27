import { useEffect, useMemo, useState } from "react";
import { Archive, MailOpen, Trash2 } from "lucide-react";
import { firestoreService } from "~/lib/firestore";
import { FirestoreErrorBanner } from "~/components/admin/FirestoreErrorBanner";
import { toast } from "~/components/ui/toast";
import type { Message } from "~/types";

export { AdminHydrateFallback as HydrateFallback } from "~/components/admin/AdminHydrateFallback";

export function meta() {
  return [{ title: "Messages — Portfolio Admin" }];
}

export async function clientLoader() {
  try {
    const messages = await firestoreService.messages.listAll();
    return { messages, error: null as string | null };
  } catch (err) {
    return {
      messages: [] as Message[],
      error: err instanceof Error ? err.message : "Failed to load messages.",
    };
  }
}
clientLoader.hydrate = true as const;

type FilterTab = "inbox" | "unread" | "archived";

export default function AdminMessagesPage({
  loaderData,
}: {
  loaderData?: { messages: Message[]; error: string | null };
}) {
  const [messages, setMessages] = useState<Message[]>(loaderData?.messages || []);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("inbox");

  useEffect(() => {
    if (loaderData?.messages) setMessages(loaderData.messages);
  }, [loaderData?.messages]);

  const unreadCount = messages.filter((m) => !m.read && !m.archived).length;
  const archivedCount = messages.filter((m) => !!m.archived).length;

  const visibleMessages = useMemo(() => {
    if (tab === "unread") return messages.filter((m) => !m.read && !m.archived);
    if (tab === "archived") return messages.filter((m) => !!m.archived);
    return messages.filter((m) => !m.archived);
  }, [messages, tab]);

  const setRead = async (id: string, read: boolean) => {
    try {
      await firestoreService.messages.setRead(id, read);
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read } : m)));
    } catch {
      toast.add({ title: "Could not update message", type: "error" });
    }
  };

  const toggleArchive = async (msg: Message) => {
    const next = !msg.archived;
    try {
      await firestoreService.messages.setArchived(msg.id, next);
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, archived: next } : m)));
      toast.add({ title: next ? "Message archived" : "Moved to inbox", type: "info" });
    } catch {
      toast.add({ title: "Could not update message", type: "error" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Permanently delete this message?")) return;
    try {
      await firestoreService.messages.delete(id);
      setMessages((prev) => prev.filter((m) => m.id !== id));
      toast.add({ title: "Message deleted", type: "info" });
    } catch {
      toast.add({ title: "Could not delete message", type: "error" });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Contact Messages
          </h1>
          <p className="text-sm text-muted-foreground font-mono">
            {unreadCount} unread · {messages.length - archivedCount} active · {archivedCount} archived
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter messages">
          {(
            [
              { id: "inbox", label: `Inbox (${messages.length - archivedCount})` },
              { id: "unread", label: `Unread (${unreadCount})` },
              { id: "archived", label: `Archived (${archivedCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              aria-pressed={tab === item.id}
              className={`min-h-10 sm:min-h-8 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? "bg-ink text-paper"
                  : "border border-border bg-panel text-muted-foreground hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <FirestoreErrorBanner error={loaderData?.error} />

      <div className="space-y-3">
        {visibleMessages.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-panel p-12 text-center text-sm text-muted-foreground">
            {tab === "unread"
              ? "All caught up — no unread messages."
              : tab === "archived"
              ? "No archived messages."
              : "No messages yet. Inquiries submitted via the portfolio contact form will appear here."}
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isExpanded = expandedId === msg.id;
            return (
              <article
                key={msg.id}
                className={`rounded-lg border bg-panel p-5 transition-colors ${
                  !msg.read ? "border-pass/50" : "border-border"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedId(isExpanded ? null : msg.id);
                      if (!msg.read) setRead(msg.id, true);
                    }}
                    className="flex-1 text-left space-y-1.5"
                    aria-expanded={isExpanded}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{msg.name || "Anonymous"}</span>
                      <span className="text-xs text-muted-foreground font-mono">{msg.email}</span>
                      {!msg.read && (
                        <span className="rounded bg-pass px-1.5 py-0.5 font-mono text-[10px] font-semibold text-pass-foreground">
                          UNREAD
                        </span>
                      )}
                    </div>
                    {msg.subject && (
                      <p className="text-sm font-medium text-ink">{msg.subject}</p>
                    )}
                    {!isExpanded && (
                      <p className="text-sm text-muted-foreground line-clamp-2">{msg.body}</p>
                    )}
                    <p className="text-[11px] text-muted-foreground/80 font-mono">
                      {new Date(msg.createdAt).toLocaleString()}
                    </p>
                  </button>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <a
                      href={`mailto:${msg.email}?subject=${encodeURIComponent(`Re: ${msg.subject || "Your inquiry"}`)}`}
                      className="inline-flex min-h-10 sm:min-h-8 items-center rounded-md bg-ink px-3 py-1.5 text-xs font-medium text-paper hover:bg-ink/90"
                    >
                      Reply
                    </a>
                    <button
                      type="button"
                      onClick={() => setRead(msg.id, !msg.read)}
                      className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                      title={msg.read ? "Mark unread" : "Mark read"}
                    >
                      <MailOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      {msg.read ? "Unread" : "Read"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleArchive(msg)}
                      className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-md border border-border bg-panel px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                    >
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                      {msg.archived ? "Restore" : "Archive"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(msg.id)}
                      className="inline-flex min-h-10 sm:min-h-8 items-center gap-1 rounded-md border border-signal/30 bg-panel px-2.5 py-1.5 text-xs font-medium text-signal hover:bg-signal/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-border text-sm text-ink/90 whitespace-pre-wrap leading-relaxed">
                    {msg.body}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
