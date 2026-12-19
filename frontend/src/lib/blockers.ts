import type { Blocker } from "./types";

const LABELS: Record<string, [string, string]> = {
  // type: [singular, plural]
  contacts: ["contact", "contacts"],
  deals: ["deal", "deals"],
  activities: ["activity", "activities"],
};

function phrase(b: Blocker): string {
  const [one, many] = LABELS[b.type] ?? [b.type, b.type];
  return `${b.count} ${b.count === 1 ? one : many}`;
}

/** Human list, e.g. [contacts:3, deals:2] -> "3 contacts and 2 deals". */
export function blockerList(blockers: Blocker[]): string {
  const parts = blockers.map(phrase);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/** The full blocked-delete message for the dialog. */
export function blockerMessage(recordKind: string, blockers: Blocker[]): string {
  return `This ${recordKind} can't be deleted while ${blockerList(
    blockers,
  )} are linked to it. Reassign or delete those first.`;
}
