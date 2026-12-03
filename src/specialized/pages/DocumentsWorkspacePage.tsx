import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, TextInput } from "../../components/ui/Primitives";
import {
  ActionBar,
  ContentPanel,
  DialogFrame,
  FieldRow,
  RecordList,
  RecordRow,
  SplitPane,
} from "../../components/ui/Layout";
import type { DocumentRecord } from "../domain";
import { useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";
import { SpecializedWorkspace } from "../components/Workspace";

export function DocumentsWorkspacePage({ definition }: SpecializedPageProps) {
  const { providers, companyId, showToast, refresh } = useSpecializedContext(definition);
  const [folderId, setFolderId] = useState("");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<DocumentRecord | null>(null);
  const [renameId, setRenameId] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [moveId, setMoveId] = useState("");
  const [error, setError] = useState("");

  const data = useQuery({ queryKey: ["specialized", "documents", companyId], queryFn: () => providers.specializedWorkspace.listDocuments(companyId) });
  const folders = data.data?.folders ?? [];
  const allDocuments = data.data?.documents ?? [];
  const visible = allDocuments.filter((document) =>
    (!folderId || document.folderId === folderId)
    && (!query || `${document.name} ${document.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())),
  );

  function invalidate() { refresh(); void data.refetch(); }

  const upload = useMutation({ mutationFn: (file: File) => {
    setError("");
    const unsafe = /<script|javascript:|\.html?$/i.test(file.name) || file.type.includes("html") || file.type.includes("javascript");
    if (unsafe || file.size > 10 * 1024 * 1024) {
      const message = unsafe ? "HTML and script files are not accepted in this mock library." : "Files must be 10 MB or smaller.";
      setError(message);
      return Promise.reject(new Error(message));
    }
    return providers.specializedWorkspace.addDocument({
      companyId, name: file.name, folderId: folderId || folders[0]?.id || "folder-root",
      category: file.type.startsWith("image/") ? "images" : "uploads", tags: ["uploaded"],
      kind: file.type.startsWith("image/") ? "image" : file.type === "application/pdf" ? "pdf" : "text",
      fileName: file.name, mimeType: file.type || "application/octet-stream", size: file.size,
      origin: "simulated", relatedModel: undefined, relatedId: undefined,
    }).then(() => { showToast("File metadata captured", "File bytes are not uploaded or stored."); invalidate(); })
      .catch((caught: unknown) => { setError(caught instanceof Error ? caught.message : "Upload failed."); throw caught; });
  } });
  const update = useMutation({ mutationFn: (input: { id: string; patch: Parameters<typeof providers.specializedWorkspace.updateDocument>[1] }) => providers.specializedWorkspace.updateDocument(input.id, input.patch).then(() => { invalidate(); }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Update failed.")) });
  const archive = useMutation({ mutationFn: (document: DocumentRecord) => providers.specializedWorkspace.updateDocument(document.id, { archived: !document.archived }).then(() => { showToast(document.archived ? "Document restored" : "Document archived", "Mock metadata only."); invalidate(); }).catch((caught: unknown) => setError(caught instanceof Error ? caught.message : "Update failed.")) });

  const renameTarget = allDocuments.find((document) => document.id === renameId);
  const moveTarget = allDocuments.find((document) => document.id === moveId);

  return (
    <SpecializedWorkspace
      definition={definition}
      description="Folders, tags and metadata for mock documents. File bytes never leave this browser."
      meta={<Badge tone="warning">Metadata only · no file bytes stored</Badge>}
    >
      <SplitPane
        label="Document library"
        side="start"
        primary={
          <ContentPanel
            title="Folders"
            description="Filter the library by folder."
            actions={<Badge tone="neutral">{folders.length}</Badge>}
          >
            <RecordList label="Document folders">
              <RecordRow
                active={!folderId}
                onSelect={() => setFolderId("")}
                title="All documents"
                meta={`${allDocuments.filter((document) => !document.archived).length} active`}
              />
              {folders.map((folder) => (
                <RecordRow
                  key={folder.id}
                  active={folderId === folder.id}
                  onSelect={() => setFolderId(folder.id)}
                  title={folder.name}
                  meta={`${allDocuments.filter((document) => document.folderId === folder.id && !document.archived).length} documents`}
                />
              ))}
            </RecordList>
          </ContentPanel>
        }
        secondary={
          <ContentPanel
            title="Document library"
            description="Upload captures name, type and size only. Preview does not open file content."
            actions={
              <label className="button button--primary" htmlFor="specialized-upload">
                Simulate upload
                <input
                  id="specialized-upload"
                  type="file"
                  accept=".pdf,image/*,.txt,.csv"
                  hidden
                  onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload.mutate(file); event.target.value = ""; }}
                />
              </label>
            }
          >
            <TextInput label="Search documents and tags" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Invoice, contract, posted..." />
            {error && <p className="specialized-error" role="alert">{error}</p>}
            {visible.length ? (
              <RecordList label="Documents">
                {visible.map((document) => (
                  <RecordRow
                    key={document.id}
                    title={document.name}
                    subtitle={`${document.fileName} · ${document.mimeType} · ${document.size.toLocaleString("en-PK")} bytes · ${document.origin}`}
                    meta={`Tags: ${document.tags.join(", ") || "none"}${document.relatedModel ? ` · Related to ${document.relatedModel}` : ""}`}
                    status={<Badge tone={document.archived ? "neutral" : document.kind === "unsafe" ? "danger" : "info"}>{document.archived ? "Archived" : document.kind}</Badge>}
                    action={
                      <ActionBar>
                        <Button variant="ghost" onClick={() => setPreview(document)}>Preview</Button>
                        <Button variant="ghost" onClick={() => { setRenameId(document.id); setRenameValue(document.name); }}>Rename</Button>
                        <Button variant="ghost" onClick={() => setMoveId(document.id)}>Move</Button>
                        <Button variant="ghost" onClick={() => archive.mutate(document)}>{document.archived ? "Restore" : "Archive"}</Button>
                        <Button variant="ghost" onClick={() => showToast("Simulated download", "No file bytes are available in this demo.")}>Download</Button>
                      </ActionBar>
                    }
                  />
                ))}
              </RecordList>
            ) : <EmptyState title="No documents found" description="Choose another folder or search term." />}
          </ContentPanel>
        }
      />

      <DialogFrame
        open={Boolean(preview)}
        onOpenChange={(open) => { if (!open) setPreview(null); }}
        title={preview?.name ?? "Document preview"}
        description="Simulated preview · metadata only, no file content is rendered."
        actions={<Button variant="secondary" onClick={() => setPreview(null)}>Close</Button>}
      >
        {preview && (
          <dl className="v2-field-list">
            <FieldRow label="File" value={preview.fileName} />
            <FieldRow label="Type" value={preview.mimeType} />
            <FieldRow label="Size" value={`${preview.size.toLocaleString("en-PK")} bytes`} numeric />
            <FieldRow label="Folder" value={folders.find((folder) => folder.id === preview.folderId)?.name ?? "Unknown"} />
            <FieldRow label="Tags" value={preview.tags.join(", ") || "none"} />
            <FieldRow label="Origin" value={`${preview.origin} · ${preview.kind}`} />
          </dl>
        )}
      </DialogFrame>

      <DialogFrame
        open={Boolean(renameTarget)}
        onOpenChange={(open) => { if (!open) setRenameId(""); }}
        title="Rename document"
        description="Only the mock metadata name changes."
        actions={
          <>
            <Button variant="ghost" onClick={() => setRenameId("")}>Cancel</Button>
            <Button
              disabled={!renameValue.trim()}
              loading={update.isPending}
              onClick={() => { if (renameTarget) update.mutate({ id: renameTarget.id, patch: { name: renameValue.trim() } }); setRenameId(""); }}
            >
              Save name
            </Button>
          </>
        }
      >
        <TextInput label="New name" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
      </DialogFrame>

      <DialogFrame
        open={Boolean(moveTarget)}
        onOpenChange={(open) => { if (!open) setMoveId(""); }}
        title="Move document"
        description="Choose another mock folder."
        actions={<Button variant="ghost" onClick={() => setMoveId("")}>Cancel</Button>}
      >
        {moveTarget && (
          <SelectField
            label="Move to folder"
            value={moveTarget.folderId}
            onValueChange={(value) => { update.mutate({ id: moveTarget.id, patch: { folderId: value } }); setMoveId(""); }}
            options={folders.map((folder) => ({ value: folder.id, label: folder.name }))}
          />
        )}
      </DialogFrame>
    </SpecializedWorkspace>
  );
}
