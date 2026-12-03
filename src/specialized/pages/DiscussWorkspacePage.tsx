import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Avatar, Badge, Button, EmptyState, TextArea, TextInput } from "../../components/ui/Primitives";
import { ActionBar, ContentPanel, RecordList, RecordRow, SplitPane } from "../../components/ui/Layout";
import type { MessageAttachment } from "../domain";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { SpecializedWorkspace } from "../components/Workspace";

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
    <SpecializedWorkspace
      definition={definition}
      description="Shared mock channels and direct messages. Nothing is delivered or notified."
      meta={<Badge tone="warning">No real messages are sent</Badge>}
    >
      <SplitPane
        label="Discuss workspace"
        side="start"
        primary={
          <ContentPanel
            title="Conversations"
            description="Channels, direct messages and record threads."
            actions={<Badge tone="neutral">{conversations.data?.length ?? 0}</Badge>}
          >
            <RecordList label="Conversations">
              {(conversations.data ?? []).map((conversation) => (
                <RecordRow
                  key={conversation.id}
                  active={selected?.id === conversation.id}
                  onSelect={() => {
                    setConversationId(conversation.id);
                    setQuery("");
                    if (conversation.unread) void markRead.mutate(conversation.id);
                  }}
                  title={conversation.label}
                  subtitle={`${conversation.kind}${conversation.relatedModel ? ` · ${conversation.relatedModel}` : ""}`}
                  status={conversation.unread > 0 ? <Badge tone="iris">{conversation.unread}</Badge> : undefined}
                />
              ))}
            </RecordList>
          </ContentPanel>
        }
        secondary={
          <ContentPanel
            title={selected?.label ?? "No conversation"}
            description="Shared mock history only · no notifications or delivery"
            actions={<TextInput label="Search in conversation" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages" />}
            footer={
              <div className="v2-layout__stack">
                <ActionBar align="start">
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
                </ActionBar>
                <p className="v2-hint">Mentions are parsed for display only. Attachments store name, type and size; file bytes are never uploaded.</p>
              </div>
            }
          >
            {visibleMessages.length ? (
              <div className="specialized-message-list">
                {visibleMessages.map((message) => (
                  <div className={`specialized-message ${message.authorId === userId ? "specialized-message--own" : ""}`} key={message.id}>
                    <div className="specialized-cell-stack">
                      <strong><Avatar name={message.authorId} size="sm" /> {message.authorId}</strong>
                      <small>{new Date(message.createdAt).toLocaleString("en-PK")}</small>
                    </div>
                    <p>{message.body}</p>
                    {message.mentions.length > 0 && <p className="v2-hint">Mentions: {message.mentions.join(", ")}</p>}
                    {message.attachments.map((item) => <Badge key={item.name} tone="info">Attached: {item.name} · {item.size} bytes</Badge>)}
                  </div>
                ))}
              </div>
            ) : <EmptyState title="No messages found" description="Send a mock message or change the search term." />}
            {error && <p className="specialized-error" role="alert">{error}</p>}
            <TextArea label="Message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type @Samira to mention a teammate" />
          </ContentPanel>
        }
      />
    </SpecializedWorkspace>
  );
}
