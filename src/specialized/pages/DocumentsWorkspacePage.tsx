import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Badge, Button, EmptyState, SelectField, Surface, TextInput } from "../../components/ui/Primitives";
import type { DocumentRecord } from "../domain";
import { SpecializedPageFrame, useSpecializedContext } from "../SpecializedContext";
import type { SpecializedPageProps } from "../contracts";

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

  return (
    <SpecializedPageFrame definition={definition} actions={<Badge tone="warning">Metadata only · no file bytes are stored</Badge>}>
      <div className="specialized-grid">
        <Surface>
          <h2 className="specialized-section-title">Folders</h2>
          <button type="button" className={`specialized-conversation ${!folderId ? "specialized-conversation--active" : ""}`} onClick={() => setFolderId("")}>
            <strong>All documents</strong><span className="specialized-subtle">{allDocuments.filter((document) => !document.archived).length} active</span>
          </button>
          <div className="specialized-conversation-list">
            {folders.map((folder) => (
              <button type="button" key={folder.id} className={`specialized-conversation ${folderId === folder.id ? "specialized-conversation--active" : ""}`} onClick={() => setFolderId(folder.id)}>
                <strong>{folder.name}</strong>
                <span className="specialized-subtle">{allDocuments.filter((document) => document.folderId === folder.id && !document.archived).length} documents</span>
              </button>
            ))}
          </div>
        </Surface>

        <div className="specialized-stack">
          <Surface>
            <div className="specialized-toolbar">
              <div>
                <h2 className="specialized-section-title">Document library</h2>
                <p className="specialized-subtle">Upload captures name, type and size only. Preview does not open file content.</p>
              </div>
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
            </div>
            <TextInput label="Search documents and tags" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Invoice, contract, posted..." />
            {error && <p className="specialized-error" role="alert">{error}</p>}
            {visible.length ? (
              <div className="specialized-conversation-list">
                {visible.map((document) => (
                  <div className="specialized-conversation" key={document.id}>
                    <div className="specialized-toolbar">
                      <strong>{document.name}</strong>
                      <div className="specialized-actions">
                        <Badge tone={document.archived ? "neutral" : document.kind === "unsafe" ? "danger" : "info"}>{document.archived ? "Archived" : document.kind}</Badge>
                        <Button variant="ghost" onClick={() => { setPreview(document); }}>Preview</Button>
                        <Button variant="ghost" onClick={() => { setRenameId(document.id); setRenameValue(document.name); }}>Rename</Button>
                        <Button variant="ghost" onClick={() => setMoveId(document.id)}>Move</Button>
                        <Button variant="ghost" onClick={() => archive.mutate(document)}>{document.archived ? "Restore" : "Archive"}</Button>
                        <Button variant="ghost" onClick={() => showToast("Simulated download", "No file bytes are available in this demo.")}>Download</Button>
                      </div>
                    </div>
                    <span className="specialized-subtle">{document.fileName} · {document.mimeType} · {document.size.toLocaleString("en-PK")} bytes · {document.origin}</span>
                    <span className="specialized-subtle">Tags: {document.tags.join(", ") || "none"}{document.relatedModel ? ` · Related to ${document.relatedModel}` : ""}</span>
                    {renameId === document.id && (
                      <div className="specialized-actions">
                        <TextInput label="New name" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
                        <Button disabled={!renameValue.trim()} loading={update.isPending} onClick={() => { update.mutate({ id: document.id, patch: { name: renameValue.trim() } }); setRenameId(""); }}>Save name</Button>
                        <Button variant="ghost" onClick={() => setRenameId("")}>Cancel</Button>
                      </div>
                    )}
                    {moveId === document.id && (
                      <div className="specialized-actions">
                        <SelectField label="Move to folder" value={document.folderId} onValueChange={(value) => { update.mutate({ id: document.id, patch: { folderId: value } }); setMoveId(""); }} options={folders.map((folder) => ({ value: folder.id, label: folder.name }))} />
                        <Button variant="ghost" onClick={() => setMoveId("")}>Cancel</Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : <EmptyState title="No documents found" description="Choose another folder or search term." />}
          </Surface>
        </div>
      </div>

      <Dialog.Root open={Boolean(preview)} onOpenChange={(open) => { if (!open) setPreview(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content specialized-preview" aria-describedby={undefined}>
            <div className="specialized-toolbar">
              <Dialog.Title>{preview?.name}</Dialog.Title>
              <Dialog.Close asChild><Button variant="ghost">Close</Button></Dialog.Close>
            </div>
            <p className="specialized-subtle">Simulated preview · metadata only, no file content is rendered.</p>
            {preview && (
              <Surface className="specialized-preview">
                <h2>{preview.name}</h2>
                <p>{preview.fileName} · {preview.mimeType} · {preview.size.toLocaleString("en-PK")} bytes</p>
                <p>Folder: {folders.find((folder) => folder.id === preview.folderId)?.name ?? "Unknown"}</p>
                <p>Tags: {preview.tags.join(", ") || "none"}</p>
                <p>Origin: {preview.origin} · Kind: {preview.kind}</p>
              </Surface>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </SpecializedPageFrame>
  );
}
