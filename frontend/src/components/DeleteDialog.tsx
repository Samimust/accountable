import { useState } from "react";
import { ApiError } from "../lib/api";
import { blockerMessage } from "../lib/blockers";
import type { Blocker } from "../lib/types";

interface DeleteDialogProps {
  recordKind: string; // "organization" | "contact" | "deal" | "activity"
  recordName: string;
  /** What happens to linked records if the delete is allowed. */
  cascadeNote?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

export function DeleteDialog({
  recordKind,
  recordName,
  cascadeNote,
  onConfirm,
  onClose,
}: DeleteDialogProps) {
  const [blockers, setBlockers] = useState<Blocker[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const blocked = blockers !== null && blockers.length > 0;

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.blockers) {
        setBlockers(e.blockers);
      } else {
        setError(e instanceof Error ? e.message : "Delete failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={`Delete ${recordKind}`}>
      <div className="dialog">
        <h3>Delete {recordKind}</h3>
        {blocked ? (
          <p role="alert">{blockerMessage(recordKind, blockers!)}</p>
        ) : (
          <p>
            Delete <b>{recordName}</b>? This can't be undone.
            {cascadeNote ? ` ${cascadeNote}` : ""}
          </p>
        )}
        {error && <p className="err">{error}</p>}
        <div className="actions">
          <button className="btn subtle" onClick={onClose} disabled={busy}>
            {blocked ? "Close" : "Cancel"}
          </button>
          {!blocked && (
            <button className="btn danger" onClick={handleConfirm} disabled={busy}>
              {busy ? "Deleting…" : "Delete"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
