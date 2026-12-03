import { useId, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import "../../spectrum/layout.css";

/**
 * Universal Spectrum V2 layout primitives. Every standard, specialized and
 * metadata-driven interface composes these instead of re-inventing spacing.
 */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <header className="v2-page-head v2-layout__header">
      <div>
        {eyebrow && <p className="v2-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {(actions || meta) && (
        <div className="v2-head-meta">
          {meta}
          {actions && <ActionBar>{actions}</ActionBar>}
        </div>
      )}
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
  level = 2,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  level?: 2 | 3;
}) {
  const Heading = level === 3 ? "h3" : "h2";
  return (
    <div className="v2-section-head">
      <div>
        <Heading>{title}</Heading>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="v2-section-head__actions">{actions}</div>}
    </div>
  );
}

export function ContentPanel({
  title,
  description,
  actions,
  children,
  footer,
  flush = false,
  className = "",
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={`v2-card v2-layout__panel ${className}`.trim()}>
      {(title || actions) && (
        <SectionHeader title={title ?? ""} description={description} actions={actions} />
      )}
      {description && !title && <p className="v2-card__description">{description}</p>}
      <div className={`v2-card__body${flush ? " v2-card__body--flush" : ""}`}>{children}</div>
      {footer && <div className="v2-card__footer">{footer}</div>}
    </section>
  );
}

export function FormGroup({
  title,
  description,
  columns = 2,
  children,
}: {
  title?: string;
  description?: string;
  columns?: 1 | 2 | 3;
  children: ReactNode;
}) {
  return (
    <fieldset className="v2-form-group">
      {title && <legend>{title}</legend>}
      {description && <p className="v2-form-group__description">{description}</p>}
      <div className={`v2-form-grid v2-form-grid--${columns}`}>{children}</div>
    </fieldset>
  );
}

export function FieldRow({
  label,
  value,
  hint,
  numeric = false,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  numeric?: boolean;
}) {
  return (
    <div className="v2-field-row">
      <dt>{label}</dt>
      <dd className={numeric ? "v2-numeric" : undefined}>
        {value}
        {hint && <small>{hint}</small>}
      </dd>
    </div>
  );
}

export function ActionBar({
  children,
  align = "end",
  label,
}: {
  children: ReactNode;
  align?: "start" | "end" | "between";
  label?: string;
}) {
  return (
    <div className={`v2-action-bar v2-action-bar--${align}`} role="group" aria-label={label}>
      {children}
    </div>
  );
}

export interface TabItem {
  id: string;
  label: string;
  badge?: ReactNode;
}

export function TabNav({
  tabs,
  activeId,
  onChange,
  label = "Sections",
}: {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  return (
    <div className="v2-tab-list" role="tablist" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          className="v2-tab-trigger"
          data-state={tab.id === activeId ? "active" : "inactive"}
          aria-selected={tab.id === activeId}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.badge}
        </button>
      ))}
    </div>
  );
}

export function RecordList({ children, label }: { children: ReactNode; label: string }) {
  return <ul className="v2-record-list" aria-label={label}>{children}</ul>;
}

export function RecordRow({
  title,
  subtitle,
  meta,
  value,
  status,
  action,
  active = false,
  onSelect,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  meta?: ReactNode;
  value?: ReactNode;
  status?: ReactNode;
  action?: ReactNode;
  active?: boolean;
  onSelect?: () => void;
}) {
  const content = (
    <>
      <span className="v2-record-row__copy">
        <strong>{title}</strong>
        {subtitle && <span>{subtitle}</span>}
        {meta && <small>{meta}</small>}
      </span>
      {status && <span className="v2-record-row__status">{status}</span>}
      {value && <span className="v2-record-row__value v2-numeric">{value}</span>}
    </>
  );
  return (
    <li className={`v2-record-row${active ? " is-active" : ""}`}>
      {onSelect ? (
        <button type="button" className="v2-record-row__button" aria-pressed={active} onClick={onSelect}>
          {content}
        </button>
      ) : (
        <div className="v2-record-row__static">{content}</div>
      )}
      {action && <div className="v2-record-row__action">{action}</div>}
    </li>
  );
}

export interface SummaryItem {
  label: string;
  value: ReactNode;
  hint?: string;
  emphasis?: boolean;
}

export function FinancialSummary({
  items,
  label = "Financial summary",
  footer,
}: {
  items: SummaryItem[];
  label?: string;
  footer?: ReactNode;
}) {
  return (
    <section className="v2-fin-summary" aria-label={label}>
      <dl>
        {items.map((item) => (
          <div key={item.label} className={item.emphasis ? "is-emphasis" : undefined}>
            <dt>{item.label}</dt>
            <dd className="v2-numeric">{item.value}</dd>
            {item.hint && <dd className="v2-fin-summary__hint">{item.hint}</dd>}
          </div>
        ))}
      </dl>
      {footer && <p className="v2-fin-summary__footer">{footer}</p>}
    </section>
  );
}

export function SplitPane({
  primary,
  secondary,
  side = "end",
  label,
  className = "",
}: {
  primary: ReactNode;
  secondary: ReactNode;
  side?: "start" | "end";
  label?: string;
  className?: string;
}) {
  return (
    <div className={`v2-split v2-split--secondary-${side} ${className}`.trim()} role="group" aria-label={label}>
      <div className="v2-split__primary">{primary}</div>
      <div className="v2-split__secondary">{secondary}</div>
    </div>
  );
}

export function DialogFrame({
  open,
  onOpenChange,
  title,
  description,
  children,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="v2-overlay" />
        <Dialog.Content className="v2-dialog-content" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined}>
          <Dialog.Title id={titleId}>{title}</Dialog.Title>
          {description && <Dialog.Description id={descriptionId}>{description}</Dialog.Description>}
          <div className="v2-dialog__body">{children}</div>
          {actions && <div className="v2-dialog-actions">{actions}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ReportContainer({
  title,
  description,
  meta,
  actions,
  children,
  footer,
}: {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="v2-card v2-report" aria-label={title}>
      <SectionHeader title={title} description={description} actions={actions} />
      {meta && <div className="v2-report__meta">{meta}</div>}
      <div className="v2-card__body">{children}</div>
      {footer && <div className="v2-card__footer">{footer}</div>}
    </section>
  );
}
