import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Avatar, Badge, Button, EmptyState, TextArea, TextInput } from "../../components/ui/Primitives";
import { ActionBar, ContentPanel, RecordList, RecordRow } from "../../components/ui/Layout";
import type { MessageAttachment } from "../domain";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { SpecializedWorkspace } from "../components/Workspace";
import { RecordReferenceCard } from "../components/RecordPulse";

// Shared-record references travel as a presentation-only convention inside mock
// message bodies ("[record] model|id|label"). No provider contract change and no
// delivery is implied; a future Odoo integration replaces this with mail.message
// record references.
const RECORD_PREFIX = "[record]";
const SHARE_CHOICES = [
  { value: "sale.order|SO-2026-101", label: "Sales order SO-2026-101" },
  { value: "account.move|INV-2026-084", label: "Invoice INV-2026-084" },
  { value: "product.product|FAB-COT-040", label: "Cotton fabric · 40s" },
];

function parseRecord(body: string) {
  if (!body.startsWith(RECORD_PREFIX)) return null;
  const [model, id, label] = body.slice(RECORD_PREFIX.length).trim().split("|");
  return model && id ? { model, id, label: label || id } : null;
}

type InboxFilter = "all" | "unread" | "mentions" | "activities" | "following";

const filters: Array<{ id: InboxFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "mentions", label: "Mentions" },
  { id: "activities", label: "Activities" },
  { id: "following", label: "Following" },
];

export function DiscussWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, userId, showToast, refresh } = useSpecializedContext(definition);
  const [conversationId, setConversationId] = useState("");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [query, setQuery] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [share, setShare] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [error, setError] = useState("");

  const conversations = useQuery({ queryKey: ["specialized", "conversations", companyId], queryFn: () => providers.specializedWorkspace.listConversations(companyId) });
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: () => providers.notifications.listNotifications() });
  const selected = (conversations.data ?? []).find((conversation) => conversation.id === conversationId) ?? conversations.data?.[0];
  const messages = useQuery({ queryKey: ["specialized", "messages", companyId, selected?.id], queryFn: () => providers.specializedWorkspace.listMessages(companyId, selected!.id), enabled: Boolean(selected) });
  const visibleMessages = (messages.data ?? []).filter((message) => !query || message.body.toLowerCase().includes(query.toLowerCase()) || message.mentions.some((mention) => mention.includes(query.toLowerCase())));

  const inboxItems = useMemo(() => {
    return filter === "activities"
      ? (notifications.data ?? []).filter((notification) => Boolean(notification.path))
      : [];
  }, [conversations.data, filter, notifications.data]);

  const filteredConversations = (conversations.data ?? []).filter((conversation) => {
    if (listQuery && !conversation.label.toLowerCase().includes(listQuery.toLowerCase())) return false;
    if (filter === "unread") return conversation.unread > 0;
    if (filter === "following") return conversation.kind === "record";
    return true;
  });
  const unreadTotal = (conversations.data ?? []).reduce((total, conversation) => total + conversation.unread, 0);

  function invalidate() { refresh(); void conversations.refetch(); void messages.refetch(); }

  const send = useMutation({ mutationFn: () => {
    setError("");
    if (!selected) { setError("Select a conversation."); return Promise.reject(new Error("No conversation.")); }
    const [shareModel, shareId] = share.split("|");
    const recordRef = shareModel && shareId
      ? { model: shareModel, id: shareId, label: SHARE_CHOICES.find((choice) => choice.value === share)?.label ?? shareId }
      : undefined;
    const body = draft.trim() ? (replyTo ? `↳ ${replyTo}: ${draft.trim()}` : draft.trim()) : "";
    if (!body && !recordRef && !attachment) { setError("Enter a message, share a record or attach a file."); return Promise.reject(new Error("Empty message.")); }
    return providers.specializedWorkspace.sendMessage({
      companyId, conversationId: selected.id, authorId: userId,
      body, mentions: [], attachments: attachment ? [attachment] : [], recordRef,
    }).then(() => { setDraft(""); setAttachment(null); setShare(""); setReplyTo(null); showToast("Mock message added", "No message is sent to any person or service."); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The message could not be added."); throw caught; });
  } });
  const markRead = useMutation({ mutationFn: (id: string) => providers.specializedWorkspace.markConversationRead(id).then(invalidate) });

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Channels, direct messages and record threads in one business communication workspace. Nothing is delivered or notified."
      meta={<Badge tone="warning">Mock conversations · no delivery</Badge>}
    >
      <div className="connect-layout">
        <aside className="connect-nav" aria-label="Business inbox">
          <ContentPanel title="Business inbox" description="Updates that need attention." actions={<Badge tone={unreadTotal ? "iris" : "neutral"}>{unreadTotal} unread</Badge>} flush>
            <div className="connect-filters" role="tablist" aria-label="Inbox filters">
              {filters.map((entry) => (
                <button key={entry.id} type="button" role="tab" aria-selected={filter === entry.id} className={filter === entry.id ? "is-active" : ""} onClick={() => setFilter(entry.id)}>{entry.label}</button>
              ))}
            </div>
            {filter === "activities" ? (
              inboxItems.length ? (
                <ul className="connect-inbox">
                  {inboxItems.map((item) => (
                    <li key={item.id}>
                      <strong>{item.title}</strong>
                      <small>{item.message}</small>
                      <Badge tone={item.read ? "neutral" : "iris"}>{item.read ? "Read" : "Unread"}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <p className="connect-empty">No simulated activities for this role.</p>
            ) : (
              <>
                <div className="connect-search"><TextInput label="Search conversations" value={listQuery} onChange={(event) => setListQuery(event.target.value)} placeholder="Search conversations" /></div>
                {filteredConversations.length ? (
                  <RecordList label="Conversations">
                    {filteredConversations.map((conversation) => (
                      <RecordRow
                        key={conversation.id}
                        active={selected?.id === conversation.id}
                        onSelect={() => {
                          setConversationId(conversation.id);
                          setQuery("");
                          if (conversation.unread > 0) void markRead.mutate(conversation.id);
                        }}
                        title={conversation.label}
                        subtitle={`${conversation.kind}${conversation.relatedModel ? ` · ${conversation.relatedModel}` : ""}${conversation.memberIds.length > 1 ? ` · ${conversation.memberIds.length} members` : ""}`}
                        status={conversation.unread > 0 ? <Badge tone="iris">{conversation.unread}</Badge> : undefined}
                      />
                    ))}
                  </RecordList>
                ) : <EmptyState title="Nothing here" description="Try another filter or search term." />}
              </>
            )}
          </ContentPanel>
        </aside>

        <section className="connect-main" aria-label="Conversation">
          <header className="connect-head">
            <div>
              <p className="connect-kind">{selected?.kind ?? "conversation"}{selected?.relatedModel ? ` · ${selected.relatedModel}` : ""}</p>
              <h2>{selected?.label ?? "No conversation"}</h2>
              <p className="connect-members">{selected ? `${selected.memberIds.length} participant${selected.memberIds.length === 1 ? "" : "s"} · mock history` : "Choose a conversation"}</p>
            </div>
            <TextInput label="Search in conversation" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" />
          </header>

          <div className="connect-messages">
            {visibleMessages.length ? visibleMessages.map((message, index) => {
              const previous = visibleMessages[index - 1];
              const day = new Date(message.createdAt).toDateString();
              const newDay = !previous || new Date(previous.createdAt).toDateString() !== day;
              const grouped = previous && previous.authorId === message.authorId && !newDay;
              const reference = message.recordRef ?? parseRecord(message.body);
              return (
                <div key={message.id}>
                  {newDay && <p className="connect-day">{new Date(message.createdAt).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}</p>}
                  <article className={`connect-message ${grouped ? "is-grouped" : ""} ${message.authorId === userId ? "is-own" : ""}`}>
                    {!grouped && <Avatar name={message.authorId} size="sm" />}
                    <div className="connect-message__body">
                      {!grouped && <header><strong>{message.authorId}</strong><small>{new Date(message.createdAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}</small></header>}
                      {reference ? <RecordReferenceCard model={reference.model} label={reference.label} reference={reference.id} /> : <p>{message.body}</p>}
                      {message.mentions.length > 0 && <p className="v2-hint">Mentions: {message.mentions.join(", ")}</p>}
                      {message.attachments.map((item) => <Badge key={item.name} tone="info">Attached: {item.name} · {item.size} bytes</Badge>)}
                      <div className="connect-message__actions">
                        <button type="button" onClick={() => setReplyTo(message.authorId)}>Reply</button>
                        <button type="button" onClick={() => setDraft((current) => `${current}@${message.authorId} `)}>Mention</button>
                      </div>
                    </div>
                  </article>
                </div>
              );
            }) : <EmptyState title="No messages found" description="Send a mock message or change the search term." />}
          </div>

          <div className="connect-composer">
            {replyTo && <p className="v2-hint">Replying to {replyTo} · <button type="button" className="connect-link" onClick={() => setReplyTo(null)}>cancel</button></p>}
            <TextArea label="Message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message, or type @Samira to mention a teammate" />
            <div className="connect-composer__row">
              <TextInput label="Share business record" value={share} onChange={(event) => setShare(event.target.value)} placeholder="Record reference (model|id)" />
              <label className="button button--secondary" htmlFor="specialized-attachment">
                Attach metadata
                <input id="specialized-attachment" type="file" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) setAttachment({ name: file.name, mimeType: file.type || "application/octet-stream", size: file.size }); event.target.value = ""; }} />
              </label>
            </div>
            <ActionBar align="start">
              <Button loading={send.isPending} onClick={() => send.mutate()}>Add mock message</Button>
              {SHARE_CHOICES.map((choice) => <Button key={choice.value} variant="ghost" onClick={() => setShare(choice.value)}>Share {choice.label.split(" ")[0]}</Button>)}
              {attachment && <Badge tone="info">{attachment.name} · {attachment.size} bytes</Badge>}
            </ActionBar>
            {error && <p className="specialized-error" role="alert">{error}</p>}
            <p className="v2-hint">Mentions are parsed for display only. Attachments store name, type and size; file bytes are never uploaded, and nothing is sent to real people.</p>
          </div>
        </section>
      </div>
    </SpecializedWorkspace>
  );
}
