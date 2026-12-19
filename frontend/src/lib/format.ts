// Display helpers for dates and timeline text.

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso.length <= 10 ? iso + "T00:00:00" : iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Days between a follow-up date and today (date-only, local). */
export function daysUntil(iso: string, today = new Date()): number {
  const target = new Date(iso.slice(0, 10) + "T00:00:00");
  const base = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  return Math.round((target.getTime() - base.getTime()) / 86400000);
}

export function followUpLabel(iso: string, today = new Date()): string {
  const n = daysUntil(iso, today);
  if (n < -1) return `${Math.abs(n)} days overdue`;
  if (n === -1) return "Yesterday";
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  return `In ${n} days`;
}

export function isOverdue(iso: string, today = new Date()): boolean {
  return daysUntil(iso, today) < 0;
}
