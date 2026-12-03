"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: React.ReactNode;
  closeLabel: string;
  children: React.ReactNode;
  className?: string;
  lightDismiss?: boolean;
}

/**
 * Native HTML <dialog> modal following web accessibility guidelines:
 * - Uses native showModal() for focus containment, Esc handling, and inert backdrop.
 * - Omits redundant role="dialog" / aria-modal attributes.
 * - Cleans dialog.returnValue on close and supports optional backdrop light dismiss.
 */
export function NativeDialog({
  open,
  onClose,
  titleId,
  title,
  closeLabel,
  children,
  className,
  lightDismiss = true,
}: NativeDialogProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby={lightDismiss ? "any" : "closerequest"}
      onClose={handleClose}
      onClick={(e) => {
        if (!lightDismiss) return;
        const dialog = dialogRef.current;
        if (!dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isOutside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (isOutside && dialog.open) {
          dialog.close("dismiss");
        }
      }}
      className={cn(
        "w-full max-w-lg rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0 text-[var(--text-primary)] shadow-[var(--shadow-popover)]",
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
        <h1 id={titleId} className="text-base font-semibold text-[var(--text-primary)]">
          {title}
        </h1>
        <button
          type="button"
          onClick={handleClose}
          aria-label={closeLabel}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}
