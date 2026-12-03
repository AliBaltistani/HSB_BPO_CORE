export type BadgeTone = "info" | "warning" | "success" | "purple" | "danger" | "neutral";

const TONE_CLASS_MAP: Record<BadgeTone, string> = {
  info: "bg-[var(--status-info-bg)] text-[var(--status-info-text)] border-[var(--status-info-border)]",
  warning:
    "bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]",
  success:
    "bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]",
  purple:
    "bg-[var(--status-purple-bg)] text-[var(--status-purple-text)] border-[var(--status-purple-border)]",
  danger:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]",
  neutral:
    "bg-[var(--status-neutral-bg)] text-[var(--status-neutral-text)] border-[var(--status-neutral-border)]",
};

const CODE_TO_TONE: Record<string, BadgeTone> = {
  NEW: "info",
  IN_PROGRESS: "warning",
  NO_ANSWER: "warning",
  CALLBACK: "warning",
  INTERESTED: "success",
  APPOINTMENT: "purple",
  APPOINTMENT_CONFIRMED: "purple",
  CONFIRMED: "purple",
  SCHEDULED: "info",
  COMPLETED: "success",
  DONE: "success",
  RESCHEDULED: "warning",
  NOT_INTERESTED: "danger",
  LOST_INVALID: "danger",
  WRONG_NUMBER: "danger",
  CANCELLED: "neutral",
  NO_SHOW: "danger",
  VALID: "success",
  MISSING: "warning",
  INVALID: "danger",
};

export function getStatusBadgeClasses(codeOrColor: string | null | undefined): string {
  const key = (codeOrColor ?? "").trim().toUpperCase();
  const tone = CODE_TO_TONE[key] ?? "neutral";
  return TONE_CLASS_MAP[tone];
}
