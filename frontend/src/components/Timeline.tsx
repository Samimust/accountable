import type { Activity } from "../lib/types";
import { formatDateTime } from "../lib/format";

const ICON: Record<string, string> = {
  note: "✎",
  call: "✆",
  email: "✉",
  stage_change: "↑",
};

interface Props {
  items: Activity[];
  onEdit?: (a: Activity) => void;
  onDelete?: (a: Activity) => void;
}

export function Timeline({ items, onEdit, onDelete }: Props) {
  if (items.length === 0) {
    return <div className="empty">No activity yet.</div>;
  }
  return (
    <ul className="timeline">
      {items.map((a) => {
        const editable = a.type !== "stage_change";
        return (
          <li key={a.id}>
            <div className={`ai ${a.type}`}>{ICON[a.type] ?? "•"}</div>
            <div className="txt" style={{ flex: 1 }}>
              <div>{a.description}</div>
              <div className="when">
                {formatDateTime(a.happened_at)}
                {a.follow_up_date && (
                  <>
                    {" · follow-up "}
                    {a.follow_up_date}
                    {a.follow_up_done ? " (done)" : ""}
                  </>
                )}
              </div>
            </div>
            {editable && (onEdit || onDelete) && (
              <div className="row-actions">
                {onEdit && (
                  <button className="btn subtle btn-sm" onClick={() => onEdit(a)}>
                    Edit
                  </button>
                )}
                {onDelete && (
                  <button className="btn subtle btn-sm" onClick={() => onDelete(a)}>
                    Delete
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
