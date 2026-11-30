import { useState, type ReactNode } from "react";
import * as ContextMenu from "@radix-ui/react-context-menu";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tooltip from "@radix-ui/react-tooltip";
import { useToast } from "../../app/AppProviders";
import { Button } from "./Primitives";

export function TooltipText({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={350}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content className="tooltip-content" sideOffset={6}>{label}</Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
}

export function ContextActionMenu({ children }: { children: ReactNode }) {
  const { showToast } = useToast();
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content className="menu-content" aria-label="Example context menu">
          <ContextMenu.Item className="menu-item" onSelect={() => showToast("Contact copied", "A demo contact was copied to the clipboard.")}>
            Copy contact
          </ContextMenu.Item>
          <ContextMenu.Item className="menu-item" onSelect={() => showToast("Action saved", "This is a mock interaction.")}>
            Save for later
          </ContextMenu.Item>
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

export function ConfirmationDialog({
  trigger,
  title,
  description,
  confirmLabel = "Confirm",
  onConfirm,
}: {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title className="dialog-title">{title}</Dialog.Title>
          <Dialog.Description className="dialog-description">{description}</Dialog.Description>
          <div className="dialog-actions">
            <Dialog.Close asChild><Button variant="secondary">Cancel</Button></Dialog.Close>
            <Dialog.Close asChild><Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button></Dialog.Close>
          </div>
          <Dialog.Close className="dialog-close" aria-label="Close dialog">×</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function FocusedModal({
  trigger,
  title,
  children,
}: {
  trigger: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title className="dialog-title">{title}</Dialog.Title>
          <Dialog.Description className="dialog-description">
            This focused dialog keeps the task small and dismissible.
          </Dialog.Description>
          {children}
          <Dialog.Close className="dialog-close" aria-label="Close dialog">×</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function MiniWizard() {
  const [step, setStep] = useState(1);
  return (
    <div className="wizard">
      <div className="wizard__progress"><span style={{ transform: `scaleX(${step / 2})` }} /></div>
      <p className="wizard__step">Step {step} of 2</p>
      <strong>{step === 1 ? "Choose a workspace" : "Review your setup"}</strong>
      <p>{step === 1 ? "This demonstration uses mock data only." : "Your sample workspace is ready to explore."}</p>
      <div className="wizard__actions">
        <Button variant="secondary" disabled={step === 1} onClick={() => setStep(1)}>Back</Button>
        <Button onClick={() => setStep(step === 1 ? 2 : 1)}>{step === 1 ? "Continue" : "Start again"}</Button>
      </div>
    </div>
  );
}

export function ExpandableAction({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`expandable-action ${open ? "is-open" : ""}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>{title}</span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="expandable-action__content">{children}</div>}
    </div>
  );
}
