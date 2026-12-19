import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { activitySchema, type ActivityForm as FormData } from "../../lib/schemas";
import type { Activity } from "../../lib/types";

interface Props {
  initial?: Activity;
  /** One of these two identifies what the activity is logged against. */
  contactId?: number;
  dealId?: number;
  onSubmit: (data: Partial<Activity>) => Promise<void>;
  onCancel: () => void;
}

function nowLocalInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function ActivityForm({
  initial,
  contactId,
  dealId,
  onSubmit,
  onCancel,
}: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: (initial?.type as "note" | "call" | "email") ?? "note",
      description: initial?.description ?? "",
      happened_at: initial?.happened_at
        ? initial.happened_at.slice(0, 16)
        : nowLocalInput(),
      follow_up_date: initial?.follow_up_date ?? "",
    },
  });

  return (
    <form
      onSubmit={handleSubmit((d) =>
        onSubmit({
          type: d.type,
          description: d.description,
          happened_at: new Date(d.happened_at).toISOString(),
          follow_up_date: d.follow_up_date || null,
          ...(initial ? {} : { contact_id: contactId ?? null, deal_id: dealId ?? null }),
        }),
      )}
    >
      <div className="form-row">
        <div className="field">
          <label htmlFor="a-type">Type</label>
          <select id="a-type" {...register("type")}>
            <option value="note">Note</option>
            <option value="call">Call</option>
            <option value="email">Email</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="a-when">When</label>
          <input id="a-when" type="datetime-local" {...register("happened_at")} />
          {errors.happened_at && (
            <div className="err">{errors.happened_at.message}</div>
          )}
        </div>
      </div>
      <div className="field">
        <label htmlFor="a-desc">Description</label>
        <textarea id="a-desc" {...register("description")} />
        {errors.description && (
          <div className="err">{errors.description.message}</div>
        )}
      </div>
      <div className="field">
        <label htmlFor="a-follow">Follow-up date (optional)</label>
        <input id="a-follow" type="date" {...register("follow_up_date")} />
      </div>
      <div className="actions">
        <button type="button" className="btn subtle" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn primary" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
