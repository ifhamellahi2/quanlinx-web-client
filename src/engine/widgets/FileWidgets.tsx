import { useEffect, useRef, useState } from "react";
import type { FieldRendererProps } from "../registries";

type Attachment = { id: string; name: string; size: number; type: string; status: string; progress?: number; url?: string };

const asAttachments = (value: unknown): Attachment[] => Array.isArray(value)
  ? value.filter((entry): entry is Attachment => Boolean(entry) && typeof entry === "object" && "name" in entry)
  : [];

export function FileWidget(props: FieldRendererProps) {
  const { field, value, disabled, readOnly, invalid, onChange, onError } = props;
  const widget = field.widget ?? field.type;
  const signature = JSON.stringify(value ?? []);
  const [items, setItems] = useState<Attachment[]>(() => asAttachments(value));
  const itemsRef = useRef(items);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string>();
  const timers = useRef<number[]>([]);
  const urls = useRef<string[]>([]);
  const multiple = widget === "files" || widget === "attachments" || widget === "document" || field.context?.multiple === true;
  const accept = String(field.context?.accept ?? (widget === "image" || widget === "image-upload" ? "image/*" : ""));
  const maxSize = Number(field.context?.maxSize ?? 5 * 1024 * 1024);
  const isImage = widget === "image" || widget === "image-upload";

  useEffect(() => { setItems(asAttachments(value)); }, [signature]);
  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    urls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function commit(next: Attachment[]) {
    itemsRef.current = next;
    setItems(next);
    onChange?.(next);
  }

  function add(files: FileList | null) {
    if (!files?.length) return;
    const accepted: Attachment[] = [];
    for (const file of Array.from(files)) {
      if (file.size > maxSize) {
        setError(`${file.name} exceeds the ${Math.round(maxSize / 1024 / 1024)} MB demonstration limit.`);
        onError?.("File too large.");
        continue;
      }
      if (accept && !accept.split(",").some((entry) => entry.trim().endsWith("/*")
        ? file.type.startsWith(entry.trim().split("/")[0])
        : file.type === entry.trim() || file.name.endsWith(entry.trim()))) {
        setError(`${file.name} is not an accepted file type.`);
        onError?.("Unsupported file type.");
        continue;
      }
      const url = typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : undefined;
      if (url) urls.current.push(url);
      accepted.push({ id: `${Date.now()}-${file.name}`, name: file.name, size: file.size, type: file.type, status: "uploading", progress: 0, url });
    }
    if (!accepted.length) return;
    setError(undefined);
    const next = multiple ? [...itemsRef.current, ...accepted] : accepted.slice(0, 1);
    commit(next);
    for (const attachment of accepted) {
      for (const step of [25, 50, 75, 100]) {
        const timer = window.setTimeout(() => {
          const updated = itemsRef.current.map((entry) => entry.id === attachment.id
            ? { ...entry, progress: step, status: step === 100 ? "demo-ready" : "uploading" } : entry);
          commit(updated);
        }, 150 * step / 25);
        timers.current.push(timer);
      }
    }
  }

  function remove(id: string) {
    const target = itemsRef.current.find((entry) => entry.id === id);
    if (target?.url) {
      URL.revokeObjectURL(target.url);
      urls.current = urls.current.filter((url) => url !== target.url);
    }
    commit(itemsRef.current.filter((entry) => entry.id !== id));
  }

  if (readOnly) return <output id={field.name} className="engine-widget__readonly">{items.map((entry) => entry.name).join(", ") || "—"}</output>;

  return (
    <div className="engine-file-widget" aria-invalid={invalid || undefined}>
      <div
        className={`engine-file-widget__drop ${dragging ? "is-dragging" : ""}`}
        onDragOver={(event) => { if (!disabled) { event.preventDefault(); setDragging(true); } }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); if (!disabled) add(event.dataTransfer.files); }}
      >
        <label>
          {isImage ? "Add image" : "Add file"}{multiple ? "s" : ""}
          <input id={field.name} name={field.name} type="file" multiple={multiple} accept={accept || undefined} disabled={disabled} onChange={(event) => add(event.currentTarget.files)} />
        </label>
        <span>Drag and drop here · demonstration files stay in this browser session</span>
      </div>
      {error && <p className="engine-file-widget__error" role="alert">{error}</p>}
      <ul className="engine-file-widget__list">
        {items.map((attachment) => <li key={attachment.id}>
          {isImage && attachment.url && <img className="engine-file-widget__preview" src={attachment.url} alt={`Preview of ${attachment.name}`} />}
          <div className="engine-file-widget__meta">
            <strong>{attachment.name}</strong>
            <span>{Math.ceil(attachment.size / 1024)} KB · {attachment.type || "unknown type"}</span>
            {attachment.status === "uploading" && <progress max={100} value={attachment.progress ?? 0}>{attachment.progress ?? 0}%</progress>}
            <span className="engine-file-widget__status">{attachment.status === "demo-ready" ? "Temporary demo attachment — not persisted" : "Simulating upload…"}</span>
          </div>
          <div className="engine-file-widget__actions">
            {attachment.url && <a href={attachment.url} download={attachment.name} aria-label={`Download ${attachment.name}`}>Download</a>}
            {!disabled && <button type="button" onClick={() => remove(attachment.id)}>Remove</button>}
          </div>
        </li>)}
      </ul>
      {!items.length && <p className="engine-widget__empty">No files attached.</p>}
    </div>
  );
}

export const fileWidgetKeys = ["attachment", "file", "files", "file-upload", "image", "image-upload", "document", "attachments"];
