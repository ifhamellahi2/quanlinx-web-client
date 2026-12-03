import { useMemo, useState } from "react";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  CheckmarkCircle01Icon,
  Contact01Icon,
  Notification01Icon,
  Search01Icon,
  UserCircle02Icon,
  ArrowLeft01Icon,
} from "@hugeicons/core-free-icons";
import { Avatar, Badge, Button, EmptyState, SelectField, Skeleton, TextArea, TextInput } from "../../components/ui/Primitives";
import { Icon } from "../../components/ui/Icon";
import type { MessageAttachment } from "../domain";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { RecordReferenceCard } from "../components/RecordPulse";
import { participantName, useParticipantNames } from "../identity";
import { useCompactViewport } from "../../responsive/useCompactViewport";

const SHARE_CHOICES = [
  { value: "sale.order|SO-2026-101", label: "Sales order SO-2026-101" },
  { value: "account.move|INV-2026-084", label: "Invoice INV-2026-084" },
  { value: "product.product|FAB-COT-040", label: "Cotton fabric · 40s" },
];

type ViewId = "inbox" | "mentions" | "activities" | "following";

const viewDefinitions: Array<{ id: ViewId; label: string; icon: typeof Contact01Icon }> = [
  { id: "inbox", label: "Business Inbox", icon: Notification01Icon },
  { id: "mentions", label: "Mentions", icon: Contact01Icon },
  { id: "activities", label: "My activities", icon: CheckmarkCircle01Icon },
  { id: "following", label: "Following", icon: UserCircle02Icon },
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
  const directory = useParticipantNames(companyId);
  const compact = useCompactViewport();
  const [conversationId, setConversationId] = useState("");
  const [view, setView] = useState<ViewId | null>(compact ? null : "inbox");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [listQuery, setListQuery] = useState("");
  const [recordRefValue, setRecordRefValue] = useState("");
  const [recordOpen, setRecordOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [error, setError] = useState("");

  const conversationsQuery = useQuery({ queryKey: ["specialized", "conversations", companyId], queryFn: () => providers.specializedWorkspace.listConversations(companyId) });
  const notificationsQuery = useQuery({ queryKey: ["notifications"], queryFn: () => providers.notifications.listNotifications() });
  const conversations = conversationsQuery.data ?? [];
  const notifications = notificationsQuery.data ?? [];

  const selected = conversations.find((conversation) => conversation.id === conversationId);
  const draft = selected ? drafts[selected.id] ?? "" : "";
  const setDraft = (updater: string | ((current: string) => string)) => {
    if (!selected) return;
    setDrafts((current) => {
      const previous = current[selected.id] ?? "";
      const next = typeof updater === "function" ? updater(previous) : updater;
      return { ...current, [selected.id]: next };
    });
  };
  const messagesQuery = useQuery({ queryKey: ["specialized", "messages", companyId, selected?.id], queryFn: () => providers.specializedWorkspace.listMessages(companyId, selected!.id), enabled: Boolean(selected) });
  const messages = messagesQuery.data ?? [];
  const visibleMessages = query
    ? messages.filter((message) => message.body.toLowerCase().includes(query.toLowerCase()) || message.mentions.some((mention) => mention.includes(query.toLowerCase())))
    : messages;

  const mentionQueries = useQueries({
    queries: conversations.map((conversation) => ({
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
  const unreadNotifications = notifications.filter((notification) => notification.read === false);
  const matches = (label: string) => !listQuery || label.toLowerCase().includes(listQuery.toLowerCase());

  const selectedShare = SHARE_CHOICES.find((choice) => choice.value === recordRefValue);

  function invalidate() { refresh(); void conversationsQuery.refetch(); void messagesQuery.refetch(); }

  function openConversation(id: string) {
    setConversationId(id);
    setView(null);
    setQuery("");
    setSearchOpen(false);
    const target = conversations.find((conversation) => conversation.id === id);
    if (target && target.unread > 0) void markRead.mutate(id);
  }

  function openView(next: ViewId) {
    setView(next);
    setConversationId("");
    setQuery("");
    setSearchOpen(false);
  }

  const send = useMutation({ mutationFn: () => {
    setError("");
    if (!selected) { setError("Select a conversation before writing a message."); return Promise.reject(new Error("No conversation.")); }
    const recordRef = selectedShare ? { model: selectedShare.value.split("|")[0], id: selectedShare.value.split("|")[1], label: selectedShare.label } : undefined;
    const body = draft.trim() ? (replyTo ? `↳ ${replyTo}: ${draft.trim()}` : draft.trim()) : "";
    if (!body && !recordRef && !attachment) { setError("Write a message, link a record or attach file metadata."); return Promise.reject(new Error("Empty message.")); }
    return providers.specializedWorkspace.sendMessage({
      companyId, conversationId: selected.id, authorId: userId,
      body, mentions: [], attachments: attachment ? [attachment] : [], recordRef,
    }).then(() => { setDrafts((current) => { const next = { ...current }; delete next[selected.id]; return next; }); setAttachment(null); setRecordRefValue(""); setReplyTo(null); showToast("Mock message added", "Nothing is delivered outside this browser."); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The message could not be added."); throw caught; });
  } });
  const markRead = useMutation({ mutationFn: (id: string) => providers.specializedWorkspace.markConversationRead(id).then(invalidate) });

  const conversationRow = (conversation: (typeof conversations)[number]) => (
    <button key={conversation.id} type="button" className={`connect-row ${selected?.id === conversation.id ? "is-active" : ""}`} aria-current={selected?.id === conversation.id ? "true" : undefined} onClick={() => openConversation(conversation.id)}>
      {conversation.kind === "direct" ? <Avatar name={participantName(conversation.memberIds.find((member) => member !== userId) ?? conversation.label, directory)} size="sm" /> : <span className="connect-row__mark" aria-hidden="true">{conversation.kind === "channel" ? "#" : conversation.label.slice(0, 1)}</span>}
      <span className="connect-row__label">{conversation.label}</span>
      {conversation.unread > 0 && <span className="connect-count">{conversation.unread}</span>}
    </button>
  );

  const mentionRows = mentions.filter((entry) => matches(entry.conversation.label) || matches(entry.message.body));

  return (
    <div className={`page connect-page${selected || view ? " connect-page--detail" : ""}`}>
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
              {viewDefinitions.map((entry) => (
                <button key={entry.id} type="button" className={`connect-row connect-row--view ${view === entry.id ? "is-view" : ""}`} aria-pressed={view === entry.id} onClick={() => openView(entry.id)}>
                  <Icon icon={entry.icon} size={18} />
                  <span className="connect-row__label">{entry.label}</span>
                  {entry.id === "inbox" && unreadTotal > 0 && <span className="connect-count">{unreadTotal}</span>}
                  {entry.id === "mentions" && mentions.length > 0 && <span className="connect-count">{mentions.length}</span>}
                  {entry.id === "activities" && unreadNotifications.length > 0 && <span className="connect-count">{unreadNotifications.length}</span>}
                  {entry.id === "following" && records.length > 0 && <span className="connect-count">{records.length}</span>}
                </button>
              ))}
            </div>

            <div className="connect-group">
              <p className="connect-group__label">Channels</p>
              {channels.length ? channels.filter((conversation) => matches(conversation.label)).map(conversationRow) : <p className="connect-hint">No channels supplied.</p>}
            </div>

            <div className="connect-group">
              <p className="connect-group__label">Direct messages</p>
              {directs.length ? directs.filter((conversation) => matches(conversation.label)).map(conversationRow) : <p className="connect-hint">No direct messages supplied.</p>}
            </div>

            {records.length > 0 && (
              <div className="connect-group">
                <p className="connect-group__label">Record threads</p>
                {records.filter((conversation) => matches(conversation.label)).map(conversationRow)}
              </div>
            )}

            {listQuery && !conversations.some((conversation) => matches(conversation.label)) && (
              <p className="connect-hint">No conversations match “{listQuery}”.</p>
            )}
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
          ) : selected ? (
            <>
              <header className="connect-head">
                <button type="button" className="connect-back" aria-label="Back to conversations" onClick={() => { setConversationId(""); setView(null); setQuery(""); setSearchOpen(false); }}>
                  <Icon icon={ArrowLeft01Icon} size={18} />
                </button>
                <div>
                  <h2><span className="connect-head__marker" aria-hidden="true">{selected.kind === "channel" ? "#" : selected.kind === "record" ? "◆" : "•"}</span>{selected.label}</h2>
                  <p>{selected.kind === "channel" ? `${selected.memberIds.length} participants` : selected.kind === "record" ? `Record thread · ${selected.relatedModel ?? "record"}` : "Direct message"} · mock history</p>
                </div>
                <div className="connect-head__actions">
                  {searchOpen ? (
                    <div className="connect-head__search">
                      <TextInput label="Search in conversation" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" autoFocus />
                      <button type="button" className="connect-icon-button" aria-label="Close message search" onClick={() => { setSearchOpen(false); setQuery(""); }}>
                        <Icon icon={ArrowLeft01Icon} size={16} />
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="connect-icon-button" aria-label="Search in conversation" onClick={() => setSearchOpen(true)}>
                      <Icon icon={Search01Icon} size={18} />
                    </button>
                  )}
                </div>
              </header>

              <div className="connect-messages" aria-label={`${selected.label} message history`}>
                {visibleMessages.length ? visibleMessages.map((message, index) => {
                  const previous = visibleMessages[index - 1];
                  const day = new Date(message.createdAt).toDateString();
                  const newDay = !previous || new Date(previous.createdAt).toDateString() !== day;
                  const grouped = previous && previous.authorId === message.authorId && !newDay;
                  const author = participantName(message.authorId, directory);
                  return (
                    <div key={message.id}>
                      {newDay && <p className="connect-day">{new Date(message.createdAt).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "short" })}</p>}
                      <article className={`connect-message ${grouped ? "is-grouped" : ""} ${message.authorId === userId ? "is-own" : ""}`}>
                        {!grouped ? <Avatar name={author} size="sm" /> : <span className="connect-message__gutter" aria-hidden="true" />}
                        <div className="connect-message__body">
                          {!grouped && <header><strong>{author}</strong><small>{new Date(message.createdAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" })}</small></header>}
                          <MessageBody body={message.body} recordRef={message.recordRef} />
                          {message.mentions.length > 0 && <p className="connect-mention">Mentioned: {message.mentions.map((mention) => participantName(mention, directory)).join(", ")}</p>}
                          {message.attachments.map((item) => <Badge key={item.name} tone="info">Attachment metadata · {item.name} ({item.size} bytes)</Badge>)}
                          <div className="connect-message__actions">
                            <button type="button" onClick={() => setReplyTo(author)}>Reply</button>
                            <button type="button" onClick={() => setDraft((current) => `${current}@${author} `)}>Mention</button>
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
                <div className="connect-composer__surface">
                  <TextArea label="Message" rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a message…" onFocus={(event) => { if (compact) window.setTimeout(() => event.target.scrollIntoView({ block: "nearest", behavior: "smooth" }), 250); }} />
                  {(selectedShare || attachment) && (
                    <div className="connect-composer__previews">
                      {selectedShare && (
                        <span className="connect-chip">
                          Record · {selectedShare.label}
                          <button type="button" aria-label={`Remove ${selectedShare.label}`} onClick={() => setRecordRefValue("")}>×</button>
                        </span>
                      )}
                      {attachment && (
                        <span className="connect-chip">
                          File · {attachment.name}
                          <button type="button" aria-label={`Remove ${attachment.name}`} onClick={() => setAttachment(null)}>×</button>
                        </span>
                      )}
                    </div>
                  )}
                  {recordOpen && (
                    <div className="connect-composer__record">
                      <SelectField label="Link a business record" value={recordRefValue} onValueChange={setRecordRefValue} options={[{ value: "", label: "Choose a record" }, ...SHARE_CHOICES]} />
                      <Button variant="ghost" onClick={() => setRecordOpen(false)}>Done</Button>
                    </div>
                  )}
                  <div className="connect-composer__toolbar">
                    <div className="connect-composer__tools">
                      <label className="connect-tool" htmlFor="specialized-attachment">
                        Attach
                        <input id="specialized-attachment" type="file" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) setAttachment({ name: file.name, mimeType: file.type || "application/octet-stream", size: file.size }); event.target.value = ""; }} />
                      </label>
                      <button type="button" className="connect-tool" onClick={() => setDraft((current) => `${current}@`)}>Mention</button>
                      <button type="button" className="connect-tool" aria-expanded={recordOpen} onClick={() => setRecordOpen((open) => !open)}>Link record</button>
                    </div>
                    <Button loading={send.isPending} onClick={() => send.mutate()}>Send</Button>
                  </div>
                  {replyTo && <p className="connect-reply">Replying to {replyTo} · <button type="button" className="connect-link" onClick={() => setReplyTo(null)}>cancel</button></p>}
                  {error && <p className="specialized-error" role="alert">{error}</p>}
                  <p className="connect-disclosure">Simulation only — messages, records and attachment metadata stay in this browser.</p>
                </div>
              </div>
            </>
          ) : view ? (
            <div className="connect-view">
              <header className="connect-head">
                <button type="button" className="connect-back" aria-label="Back to conversations" onClick={() => { setView(null); }}>
                  <Icon icon={ArrowLeft01Icon} size={18} />
                </button>
                <div>
                  <h2>{viewDefinitions.find((entry) => entry.id === view)?.label}</h2>
                  <p>{view === "inbox" ? "Unread conversations and assigned updates." : view === "mentions" ? "Messages that mention you." : view === "activities" ? "Assigned activities from the mock notification feed." : "Record threads you follow."}</p>
                </div>
              </header>
              <div className="connect-view__body">
                {view === "inbox" && (
                  conversations.filter((conversation) => conversation.unread > 0).length || unreadNotifications.length ? (
                    <>
                      {conversations.filter((conversation) => conversation.unread > 0).map(conversationRow)}
                      {unreadNotifications.map((notification) => (
                        <button key={notification.id} type="button" className="connect-row connect-row--stack" onClick={() => { void providers.notifications.markRead(notification.id); if (notification.path) navigate(notification.path); }}>
                          <span>{notification.title}</span>
                          <small>{notification.message}</small>
                        </button>
                      ))}
                    </>
                  ) : <EmptyState title="You are caught up" description="No unread conversations or assigned updates in this workspace." />
                )}
                {view === "mentions" && (
                  mentionRows.length ? mentionRows.map((entry) => (
                    <button key={entry.message.id} type="button" className="connect-row connect-row--stack" onClick={() => openConversation(entry.conversation.id)}>
                      <span>{entry.conversation.label} · {participantName(entry.message.authorId, directory)}</span>
                      <small>{entry.message.body.slice(0, 90)}</small>
                    </button>
                  )) : <EmptyState title={listQuery ? "No matching mentions" : "No mentions"} description={listQuery ? `No mentions match “${listQuery}”.` : "Messages that mention you will appear here."} />
                )}
                {view === "activities" && (
                  notificationsQuery.isPending ? <p className="connect-hint">Loading activities…</p>
                  : notifications.length ? notifications.map((notification) => (
                    <button key={notification.id} type="button" className="connect-row connect-row--stack" onClick={() => { void providers.notifications.markRead(notification.id); if (notification.path) navigate(notification.path); }}>
                      <span>{notification.title}</span>
                      <small>{notification.message}</small>
                      <Badge tone={notification.read ? "neutral" : "iris"}>{notification.read ? "Read" : "Unread"}</Badge>
                    </button>
                  )) : <EmptyState title="No assigned activities" description="Assigned activities are supplied by the mock activity feed." />
                )}
                {view === "following" && (
                  records.length ? records.filter((conversation) => matches(conversation.label)).map(conversationRow)
                    : <EmptyState title="No followed records" description="Record threads supplied for this workspace will appear here." />
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
