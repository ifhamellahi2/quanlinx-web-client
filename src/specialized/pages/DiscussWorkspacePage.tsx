import { useMemo, useState } from "react";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Avatar, Badge, Button, EmptyState, SelectField, Skeleton, TextArea, TextInput } from "../../components/ui/Primitives";
import type { MessageAttachment } from "../domain";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { RecordReferenceCard } from "../components/RecordPulse";

const SHARE_CHOICES = [
  { value: "sale.order|SO-2026-101", label: "Sales order SO-2026-101" },
  { value: "account.move|INV-2026-084", label: "Invoice INV-2026-084" },
  { value: "product.product|FAB-COT-040", label: "Cotton fabric · 40s" },
];

type Section = "inbox" | "mentions" | "activities" | "following" | "channel" | "direct" | "record";

const sections: Array<{ id: Section; label: string }> = [
  { id: "inbox", label: "Business Inbox" },
  { id: "mentions", label: "Mentions" },
  { id: "activities", label: "My activities" },
  { id: "following", label: "Following" },
];

function MessageBody({ body, recordRef }: { body: string; recordRef?: { model: string; id: string; label: string; status?: string } }) {
  if (recordRef) return <RecordReferenceCard model={recordRef.model} label={recordRef.label} reference={recordRef.id} status={recordRef.status} />;
  if (body.startsWith("[record]")) {
    const [model, id, label] = body.slice("[record]".length).trim().split("|");
    if (model && id && label) return <RecordReferenceCard model={model} label={label} reference={id} />;
  }
  return <p>{body}</p>;
}

export function DiscussWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, userId, showToast, refresh } = useSpecializedContext(definition);
  const navigate = useNavigate();
  const [conversationId, setConversationId] = useState("");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [query, setQuery] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [section, setSection] = useState<Section>("inbox");
  const [share, setShare] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [error, setError] = useState("");

  const conversationsQuery = useQuery({ queryKey: ["specialized", "conversations", companyId], queryFn: () => providers.specializedWorkspace.listConversations(companyId) });
  const notificationsQuery = useQuery({ queryKey: ["notifications"], queryFn: () => providers.notifications.listNotifications() });
  const conversations = conversationsQuery.data ?? [];
  const notifications = notificationsQuery.data ?? [];

  const selected = conversations.find((conversation) => conversation.id === conversationId) ?? conversations[0];
  const messagesQuery = useQuery({ queryKey: ["specialized", "messages", companyId, selected?.id], queryFn: () => providers.specializedWorkspace.listMessages(companyId, selected!.id), enabled: Boolean(selected) });
  const messages = messagesQuery.data ?? [];
  const visibleMessages = query
    ? messages.filter((message) => message.body.toLowerCase().includes(query.toLowerCase()) || message.mentions.some((mention) => mention.includes(query.toLowerCase())))
    : messages;

  // Mentions are derived from the mock message store; no new provider capability is implied.
  const mentionQueries = useQueries({
    queries: conversations.filter((conversation) => conversation.kind !== "direct" || conversation.unread > 0).map((conversation) => ({
      queryKey: ["specialized", "messages", companyId, conversation.id],
      queryFn: () => providers.specializedWorkspace.listMessages(companyId, conversation.id),
    })),
  });
  const mentions = useMemo(() => mentionQueries.flatMap((result, index) =>
    (result.data ?? [])
      .filter((message) => message.mentions.length > 0 || /@\w/.test(message.body))
      .map((message) => ({ message, conversation: conversations[index] })),
  ), [mentionQueries, conversations]);

  const channels = conversations.filter((conversation) => conversation.kind === "channel");
  const directs = conversations.filter((conversation) => conversation.kind === "direct");
  const records = conversations.filter((conversation) => conversation.kind === "record");
  const unreadTotal = conversations.reduce((total, conversation) => total + conversation.unread, 0);
  const unreadNotifications = notifications.filter((notification) => !notification.read).length;

  const matches = (label: string) => !listQuery || label.toLowerCase().includes(listQuery.toLowerCase());
  const sectionConversations = section === "following" || section === "record" ? records : section === "channel" ? channels : section === "direct" ? directs : conversations;
  const visibleConversations = sectionConversations.filter((conversation) => matches(conversation.label));

  function invalidate() { refresh(); void conversationsQuery.refetch(); void messagesQuery.refetch(); }

  const send = useMutation({ mutationFn: () => {
    setError("");
    if (!selected) { setError("Select a conversation before writing a message."); return Promise.reject(new Error("No conversation.")); }
    const [shareModel, shareId] = share.split("|");
    const recordRef = shareModel && shareId
      ? { model: shareModel, id: shareId, label: SHARE_CHOICES.find((choice) => choice.value === share)?.label ?? shareId }
      : undefined;
    const body = draft.trim() ? (replyTo ? `↳ ${replyTo}: ${draft.trim()}` : draft.trim()) : "";
    if (!body && !recordRef && !attachment) { setError("Write a message, share a record or attach file metadata."); return Promise.reject(new Error("Empty message.")); }
    return providers.specializedWorkspace.sendMessage({
      companyId, conversationId: selected.id, authorId: userId,
      body, mentions: [], attachments: attachment ? [attachment] : [], recordRef,
    }).then(() => { setDraft(""); setAttachment(null); setShare(""); setReplyTo(null); showToast("Mock message added", "Nothing is delivered outside this browser."); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The message could not be added."); throw caught; });
  } });
  const markRead = useMutation({ mutationFn: (id: string) => providers.specializedWorkspace.markConversationRead(id).then(invalidate) });

  function openConversation(id: string, kind?: Section) {
    setConversationId(id);
    setQuery("");
    if (kind) setSection(kind);
    const target = conversations.find((conversation) => conversation.id === id);
    if (target && target.unread > 0) void markRead.mutate(id);
  }

  return (
    <div className="page connect-page">
      <div className="connect-layout">
        <aside className="connect-rail" aria-label="Communication navigation">
          <header className="connect-rail__head">
            <div className="connect-rail__title">
              <h1>Connect</h1>
              {unreadTotal > 0 && <Badge tone="iris">{unreadTotal}</Badge>}
            </div>
            <TextInput label="Search conversations" value={listQuery} onChange={(event) => setListQuery(event.target.value)} placeholder="Search conversations" />
          </header>

          <nav className="connect-rail__scroll" aria-label="Conversation groups">
            <div className="connect-group">
              <p className="connect-group__label">Business communication</p>
              {sections.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className={`connect-row ${section === entry.id ? "is-active" : ""}`}
                  aria-current={section === entry.id ? "true" : undefined}
                  onClick={() => setSection(entry.id)}
                >
                  <span>{entry.label}</span>
                  {entry.id === "inbox" && unreadTotal > 0 && <span className="connect-count">{unreadTotal}</span>}
                  {entry.id === "mentions" && mentions.length > 0 && <span className="connect-count">{mentions.length}</span>}
                  {entry.id === "activities" && unreadNotifications > 0 && <span className="connect-count">{unreadNotifications}</span>}
                  {entry.id === "following" && records.length > 0 && <span className="connect-count">{records.length}</span>}
                </button>
              ))}
            </div>

            {section === "activities" ? (
              <div className="connect-group">
                <p className="connect-group__label">Assigned activities</p>
                {notifications.length ? notifications.slice(0, 8).map((notification) => (
                  <button key={notification.id} type="button" className="connect-row connect-row--stack" onClick={() => { void providers.notifications.markRead(notification.id); if (notification.path) navigate(notification.path); }}>
                    <span>{notification.title}</span>
                    <small>{notification.message}</small>
                  </button>
                )) : <p className="connect-hint">No assigned activities were supplied for this workspace.</p>}
              </div>
            ) : section === "mentions" ? (
              <div className="connect-group">
                <p className="connect-group__label">Mentions</p>
                {mentions.filter((entry) => matches(entry.conversation.label) || matches(entry.message.body)).length ? mentions
                  .filter((entry) => matches(entry.conversation.label) || matches(entry.message.body))
                  .map((entry) => (
                    <button key={entry.message.id} type="button" className="connect-row connect-row--stack" onClick={() => openConversation(entry.conversation.id, entry.conversation.kind)}>
                      <span>{entry.conversation.label}</span>
                      <small>{entry.message.body.slice(0, 60)}</small>
                    </button>
                  )) : <p className="connect-hint">{listQuery ? `No mentions match “${listQuery}”.` : "No mentions were supplied for this workspace."}</p>}
              </div>
            ) : (
              <>
                {visibleConversations.length ? (
                  <div className="connect-group">
                    <p className="connect-group__label">{section === "direct" ? "Direct messages" : section === "channel" ? "Channels" : section === "record" || section === "following" ? "Record threads" : "All conversations"}</p>
                    {visibleConversations.map((conversation) => (
                      <button
                        key={conversation.id}
                        type="button"
                        className={`connect-row ${selected?.id === conversation.id ? "is-active" : ""}`}
                        onClick={() => openConversation(conversation.id, conversation.kind)}
                      >
                        {conversation.kind === "direct" ? <Avatar name={conversation.label} size="sm" /> : <span className="connect-row__mark" aria-hidden="true">{conversation.label.slice(0, 1)}</span>}
                        <span className="connect-row__copy">
                          <span>{conversation.label}</span>
                        </span>
                        {conversation.unread > 0 && <span className="connect-count">{conversation.unread}</span>}
                      </button>
                    ))}
                  </div>
                ) : <p className="connect-hint">{listQuery ? `No conversations match “${listQuery}”.` : "No conversations in this group yet."}</p>}
              </>
            )}

            <div className="connect-group">
              <p className="connect-group__label">Channels</p>
              {channels.length ? channels.map((conversation) => (
                <button key={conversation.id} type="button" className={`connect-row ${selected?.id === conversation.id ? "is-active" : ""}`} onClick={() => openConversation(conversation.id, "channel")}>
                  <span className="connect-row__mark" aria-hidden="true">#</span>
                  <span className="connect-row__copy"><span>{conversation.label}</span></span>
                  {conversation.unread > 0 && <span className="connect-count">{conversation.unread}</span>}
                </button>
              )) : <p className="connect-hint">No channels supplied.</p>}
            </div>

            <div className="connect-group">
              <p className="connect-group__label">Direct messages</p>
              {directs.length ? directs.map((conversation) => (
                <button key={conversation.id} type="button" className={`connect-row ${selected?.id === conversation.id ? "is-active" : ""}`} onClick={() => openConversation(conversation.id, "direct")}>
                  <Avatar name={conversation.label} size="sm" />
                  <span className="connect-row__copy"><span>{conversation.label}</span></span>
                  {conversation.unread > 0 && <span className="connect-count">{conversation.unread}</span>}
                </button>
              )) : <p className="connect-hint">No direct messages supplied.</p>}
            </div>
          </nav>
        </aside>

        <section className="connect-main" aria-label="Conversation">
          {conversationsQuery.isPending ? (
            <div className="connect-state"><Skeleton className="route-loading__title" /><Skeleton className="route-loading__body" /></div>
          ) : conversationsQuery.isError ? (
            <div className="connect-state">
              <EmptyState title="Communication unavailable" description={conversationsQuery.error instanceof Error ? conversationsQuery.error.message : "The mock conversation provider could not be reached."} action={<Button variant="secondary" onClick={() => void conversationsQuery.refetch()}>Try again</Button>} />
            </div>
          ) : !conversations.length ? (
            <div className="connect-state">
              <EmptyState title="No conversations in this workspace" description="Connect shows the channels and direct messages supplied for the active company. None are available here yet." />
            </div>
          ) : !selected ? (
            <div className="connect-state">
              <EmptyState title="Select a conversation" description="Choose a channel or direct message from the rail to read its history." />
            </div>
          ) : (
            <>
              <header className="connect-head">
                <div>
                  <h2>{selected.label}</h2>
                  <p>{selected.kind === "channel" ? `${selected.memberIds.length} participants` : selected.kind === "record" ? `Record thread · ${selected.relatedModel ?? "record"}` : "Direct message"} · mock history</p>
                </div>
                <div className="connect-head__actions">
                  <TextInput label="Search in conversation" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" />
                </div>
              </header>

              <div className="connect-messages" aria-label={`${selected.label} message history`}>
                {visibleMessages.length ? visibleMessages.map((message, index) => {
                  const previous = visibleMessages[index - 1];
                  const day = new Date(message.createdAt).toDateString();
                  const newDay = !previous || new Date(previous.createdAt).toDateString() !== day;
                  const grouped = previous && previous.authorId === message.authorId && !newDay;
                  return (
                    <div key={message.id}>
                      {newDay && <p className="connect-day">{new Date(message.createdAt).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}</p>}
                      <article className={`connect-message ${grouped ? "is-grouped" : ""} ${message.authorId === userId ? "is-own" : ""}`}>
                        {!grouped ? <Avatar name={message.authorId} size="sm" /> : <span className="connect-message__gutter" aria-hidden="true" />}
                        <div className="connect-message__body">
                          {!grouped && <header><strong>{message.authorId}</strong><small>{new Date(message.createdAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}</small></header>}
                          <MessageBody body={message.body} recordRef={message.recordRef} />
                          {message.mentions.length > 0 && <p className="connect-mention">Mentioned: {message.mentions.join(", ")}</p>}
                          {message.attachments.map((item) => <Badge key={item.name} tone="info">Attachment metadata · {item.name} ({item.size} bytes)</Badge>)}
                          <div className="connect-message__actions">
                            <button type="button" onClick={() => setReplyTo(message.authorId)}>Reply</button>
                            <button type="button" onClick={() => setDraft((current) => `${current}@${message.authorId} `)}>Mention</button>
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                }) : query ? (
                  <div className="connect-state">
                    <EmptyState title="No matching messages" description={`No messages in ${selected.label} match “${query}”.`} action={<Button variant="ghost" onClick={() => setQuery("")}>Clear search</Button>} />
                  </div>
                ) : (
                  <div className="connect-state">
                    <EmptyState title="This conversation is quiet" description="No messages have been supplied yet. Write the first mock message below." />
                  </div>
                )}
              </div>

              <div className="connect-composer">
                {replyTo && <p className="connect-reply">Replying to {replyTo} · <button type="button" className="connect-link" onClick={() => setReplyTo(null)}>cancel</button></p>}
                <TextArea label="Message" rows={3} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message, or type @Samira to mention a teammate" />
                <div className="connect-composer__row">
                  <SelectField label="Share a business record" value={share} onValueChange={setShare} options={[{ value: "", label: "No record" }, ...SHARE_CHOICES]} />
                  <label className="button button--secondary" htmlFor="specialized-attachment">
                    Attach metadata
                    <input id="specialized-attachment" type="file" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) setAttachment({ name: file.name, mimeType: file.type || "application/octet-stream", size: file.size }); event.target.value = ""; }} />
                  </label>
                  <Button loading={send.isPending} onClick={() => send.mutate()}>Send mock message</Button>
                  {attachment && <Badge tone="info">{attachment.name} · {attachment.size} bytes</Badge>}
                </div>
                {error && <p className="specialized-error" role="alert">{error}</p>}
                <p className="connect-disclosure">Simulation only — messages and attachment metadata stay in this browser and are never delivered.</p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
