import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Avatar, Badge, Button, EmptyState, Surface, TextArea, TextInput } from "../../components/ui/Primitives";
import type { MessageAttachment } from "../domain";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

export function DiscussWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, userId, showToast, refresh } = useSpecializedContext(definition);
  const [conversationId, setConversationId] = useState("");
  const [draft, setDraft] = useState("");
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  const conversations = useQuery({ queryKey: ["specialized", "conversations", companyId], queryFn: () => providers.specializedWorkspace.listConversations(companyId) });
  const selected = (conversations.data ?? []).find((conversation) => conversation.id === conversationId) ?? conversations.data?.[0];
  const messages = useQuery({ queryKey: ["specialized", "messages", companyId, selected?.id], queryFn: () => providers.specializedWorkspace.listMessages(companyId, selected!.id), enabled: Boolean(selected) });
  const visibleMessages = (messages.data ?? []).filter((message) => !query || message.body.toLowerCase().includes(query.toLowerCase()) || message.mentions.some((mention) => mention.includes(query.toLowerCase())));

  function invalidate() { refresh(); void conversations.refetch(); void messages.refetch(); }

  const send = useMutation({ mutationFn: () => {
    setError("");
    if (!selected) { setError("Select a conversation."); return Promise.reject(new Error("No conversation.")); }
    if (!draft.trim() && !attachment) { setError("Enter a message or attach a file."); return Promise.reject(new Error("Empty message.")); }
    return providers.specializedWorkspace.sendMessage({
      companyId, conversationId: selected.id, authorId: userId,
      body: draft, mentions: [], attachments: attachment ? [attachment] : [],
    }).then(() => { setDraft(""); setAttachment(null); showToast("Mock message added", "No message is sent to any person or service."); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "The message could not be added."); throw caught; });
  } });
  const markRead = useMutation({ mutationFn: (id: string) => providers.specializedWorkspace.markConversationRead(id).then(invalidate) });

  return (
    <SpecializedPageFrame definition={definition} actions={<Badge tone="warning">No real messages are sent</Badge>}>
      <div className="specialized-grid">
        <Surface>
          <h2 className="specialized-section-title">Conversations</h2>
          <div className="specialized-conversation-list">
            {(conversations.data ?? []).map((conversation) => (
              <button type="button" key={conversation.id} className={`specialized-conversation ${selected?.id === conversation.id ? "specialized-conversation--active" : ""}`} onClick={() => {
                setConversationId(conversation.id);
                setQuery("");
                if (conversation.unread) void markRead.mutate(conversation.id);
              }}>
                <div className="specialized-toolbar"><strong>{conversation.label}</strong>{conversation.unread > 0 && <Badge tone="iris">{conversation.unread}</Badge>}</div>
                <span className="specialized-subtle">{conversation.kind}{conversation.relatedModel ? ` · ${conversation.relatedModel}` : ""}</span>
              </button>
            ))}
          </div>
        </Surface>

        <Surface>
          <div className="specialized-toolbar">
            <div>
              <h2 className="specialized-section-title">{selected?.label ?? "No conversation"}</h2>
              <p className="specialized-subtle">Shared mock history only · no notifications or delivery</p>
            </div>
            <TextInput label="Search in conversation" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" />
          </div>
          {visibleMessages.length ? (
            <div className="specialized-message-list">
              {visibleMessages.map((message) => (
                <div className={`specialized-message ${message.authorId === userId ? "specialized-message--own" : ""}`} key={message.id}>
                  <div className="specialized-toolbar">
                    <strong><Avatar name={message.authorId} size="sm" /> {message.authorId}</strong>
                    <small>{new Date(message.createdAt).toLocaleString("en-PK")}</small>
                  </div>
                  <span>{message.body}</span>
                  {message.mentions.length > 0 && <p className="specialized-subtle">Mentions: {message.mentions.join(", ")}</p>}
                  {message.attachments.map((item) => <Badge key={item.name} tone="info">Attached: {item.name} · {item.size} bytes</Badge>)}
                </div>
              ))}
            </div>
          ) : <EmptyState title="No messages found" description="Send a mock message or change the search term." />}
          {error && <p className="specialized-error" role="alert">{error}</p>}
          <TextArea label="Message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type @Samira to mention a teammate" />
          <div className="specialized-actions">
            <Button loading={send.isPending} onClick={() => send.mutate()}>Add mock message</Button>
            <label className="button button--secondary" htmlFor="specialized-attachment">
              Attach metadata
              <input
                id="specialized-attachment"
                type="file"
                hidden
                onChange={(event) => { const file = event.target.files?.[0]; if (file) setAttachment({ name: file.name, mimeType: file.type || "application/octet-stream", size: file.size }); event.target.value = ""; }}
              />
            </label>
            {attachment && <Badge tone="info">{attachment.name} · {attachment.size} bytes</Badge>}
            <Button variant="ghost" onClick={() => { setDraft(""); setAttachment(null); }}>Clear</Button>
          </div>
          <p className="specialized-subtle">Mentions are parsed for display only. Attachments store name, type and size; file bytes are never uploaded.</p>
        </Surface>
      </div>
    </SpecializedPageFrame>
  );
}
