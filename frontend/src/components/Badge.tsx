import { STAGE_COLOR, type Stage } from "../lib/stages";
import type { ContactStatus } from "../lib/types";

export function StatusBadge({ status }: { status: ContactStatus }) {
  const label = status.charAt(0).toUpperCase() + status.slice(1);
  return <span className={`badge status-${status}`}>{label}</span>;
}

export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span className="badge" style={{ background: "var(--neutral)", color: "var(--ink)" }}>
      <span className="dot" style={{ background: STAGE_COLOR[stage] }} />
      {stage}
    </span>
  );
}

export function LateTag() {
  return <span className="late-tag">Late</span>;
}
