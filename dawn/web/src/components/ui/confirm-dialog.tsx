import { useId, useLayoutEffect, useRef } from "react";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  pendingLabel?: string;
  confirmVariant?: "default" | "destructive";
  pending?: boolean;
  fallbackFocusId?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  pendingLabel = "Removing...",
  confirmVariant = "destructive",
  pending = false,
  fallbackFocusId,
  onCancel,
  onConfirm
}: ConfirmDialogProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    const activeElement = document.activeElement;
    returnFocusRef.current = activeElement instanceof HTMLElement ? activeElement : null;
    dialog.showModal();
    const initialFocus = dialog.querySelector<HTMLElement>("[data-dialog-autofocus]")
      ?? dialog.querySelector<HTMLElement>("button:not(:disabled)");
    (initialFocus ?? dialog).focus();

    return () => {
      if (dialog.open) dialog.close();

      const returnFocus = returnFocusRef.current;
      queueMicrotask(() => {
        if (dialog.open) return;
        const target = returnFocus?.isConnected
          ? returnFocus
          : fallbackFocusId
            ? document.getElementById(fallbackFocusId)
            : null;
        if (target instanceof HTMLElement) target.focus();
        if (returnFocusRef.current === returnFocus) returnFocusRef.current = null;
      });
    };
  }, [fallbackFocusId, open]);

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby={titleId}
      className={open
        ? "fixed inset-0 m-0 flex h-full w-full max-h-none max-w-none items-center justify-center overflow-hidden border-0 bg-transparent p-0 backdrop:bg-slate-900/25 backdrop:backdrop-blur-sm dark:backdrop:bg-slate-950/45"
        : "hidden"}
      onCancel={(event) => { event.preventDefault(); if (!pending) onCancel(); }}
    >
      <div className="flex h-full w-full items-center justify-center p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) onCancel(); }}>
        <div className="glass-strong w-full max-w-md rounded-2xl border p-6 dark:shadow-2xl dark:shadow-slate-950/20">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-danger-soft text-danger"><AlertTriangle className="h-5 w-5" /></div><div><h2 id={titleId} className="font-semibold text-foreground">{title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></div></div>
            <Button type="button" variant="ghost" size="icon" aria-label="Close dialog" disabled={pending} onClick={onCancel}><X className="h-4 w-4" /></Button>
          </div>
          <div className="mt-6 flex justify-end gap-2"><Button type="button" variant="ghost" data-dialog-autofocus onClick={onCancel} disabled={pending}>{cancelLabel}</Button><Button type="button" variant={confirmVariant} onClick={onConfirm} disabled={pending}>{pending ? pendingLabel : confirmLabel}</Button></div>
        </div>
      </div>
    </dialog>
  );
}
