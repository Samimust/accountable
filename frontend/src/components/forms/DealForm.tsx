import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { dealSchema, type DealForm as FormData } from "../../lib/schemas";
import { DEFAULT_PROBABILITY, STAGES, type Stage } from "../../lib/stages";
import { centsToDollars, dollarsToCents } from "../../lib/money";
import type { Contact, Deal, Organization } from "../../lib/types";

interface Props {
  initial?: Deal;
  organizations: Organization[];
  contacts: Contact[];
  lockedStage?: Stage; // when adding into a pipeline column
  lockedOrgId?: number;
  onSubmit: (data: Partial<Deal>) => Promise<void>;
  onCancel: () => void;
}

export function DealForm({
  initial,
  organizations,
  contacts,
  lockedStage,
  lockedOrgId,
  onSubmit,
  onCancel,
}: Props) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(dealSchema),
    defaultValues: {
      name: initial?.name ?? "",
      organization_id: initial?.organization_id ?? lockedOrgId ?? ("" as unknown as number),
      primary_contact_id: initial?.primary_contact_id ?? ("" as unknown as number),
      stage: initial?.stage ?? lockedStage ?? "New",
      value_dollars: initial ? centsToDollars(initial.value) : 0,
      probability: initial?.probability ?? DEFAULT_PROBABILITY[lockedStage ?? "New"],
      close_date: initial?.close_date ?? "",
    },
  });

  const selectedOrg = useWatch({ control, name: "organization_id" });
  const stage = useWatch({ control, name: "stage" }) as Stage;
  const probability = useWatch({ control, name: "probability" });

  // On a stage change in a NEW deal, follow the stage default unless the user
  // has already edited the probability to something non-default.
  useEffect(() => {
    if (initial) return; // editing: don't override the user
    if (Number(probability) === 0 || !probability) {
      setValue("probability", DEFAULT_PROBABILITY[stage]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const orgContacts = contacts.filter(
    (c) => c.organization_id === Number(selectedOrg),
  );

  return (
    <form
      onSubmit={handleSubmit((d) => {
        const manual = Number(d.probability) !== DEFAULT_PROBABILITY[d.stage];
        return onSubmit({
          name: d.name,
          organization_id: Number(d.organization_id),
          primary_contact_id: Number(d.primary_contact_id),
          stage: d.stage,
          value: dollarsToCents(Number(d.value_dollars)),
          probability: Number(d.probability),
          probability_is_manual: manual,
          close_date: d.close_date || null,
        });
      })}
    >
      <div className="field">
        <label htmlFor="d-name">Name</label>
        <input id="d-name" {...register("name")} />
        {errors.name && <div className="err">{errors.name.message}</div>}
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="d-org">Organization</label>
          <select id="d-org" {...register("organization_id")} disabled={!!lockedOrgId}>
            <option value="">Select…</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          {errors.organization_id && (
            <div className="err">{errors.organization_id.message}</div>
          )}
        </div>
        <div className="field">
          <label htmlFor="d-contact">Primary contact</label>
          <select id="d-contact" {...register("primary_contact_id")}>
            <option value="">Select…</option>
            {orgContacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {errors.primary_contact_id && (
            <div className="err">{errors.primary_contact_id.message}</div>
          )}
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="d-stage">Stage</label>
          <select id="d-stage" {...register("stage")} disabled={!!lockedStage}>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="d-prob">Probability (%)</label>
          <input id="d-prob" type="number" min={0} max={100} {...register("probability")} />
          {errors.probability && (
            <div className="err">{errors.probability.message}</div>
          )}
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="d-value">Value (USD)</label>
          <input id="d-value" type="number" min={0} step="1" {...register("value_dollars")} />
          {errors.value_dollars && (
            <div className="err">{errors.value_dollars.message}</div>
          )}
        </div>
        <div className="field">
          <label htmlFor="d-close">Close date</label>
          <input id="d-close" type="date" {...register("close_date")} />
        </div>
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
