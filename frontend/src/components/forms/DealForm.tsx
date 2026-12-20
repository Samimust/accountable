import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef } from "react";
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

const EMPTY_SELECT = "" as unknown as number;

/** Form defaults for a new or existing deal. */
function dealDefaults(
  initial: Deal | undefined,
  lockedStage: Stage | undefined,
  lockedOrgId: number | undefined,
): FormData {
  const stage = initial?.stage ?? lockedStage ?? "New";
  if (initial) {
    return {
      name: initial.name,
      organization_id: initial.organization_id,
      primary_contact_id: initial.primary_contact_id,
      stage,
      value_dollars: centsToDollars(initial.value),
      probability: initial.probability,
      close_date: initial.close_date ?? "",
    };
  }
  return {
    name: "",
    organization_id: lockedOrgId ?? EMPTY_SELECT,
    primary_contact_id: EMPTY_SELECT,
    stage,
    value_dollars: 0,
    probability: DEFAULT_PROBABILITY[lockedStage ?? "New"],
    close_date: "",
  };
}

/**
 * Whether the probability counts as "set by hand" (§1.4), from what the user
 * actually did — never inferred from the value:
 *  - editing: manual if they changed it, else keep the deal's own flag
 *  - new deal: manual only if the user hand-edited the probability
 */
function resolveManual(initial: Deal | undefined, prob: number, touched: boolean): boolean {
  if (!initial) return touched;
  if (prob !== initial.probability) return true;
  return initial.probability_is_manual;
}

/** Map validated form fields to the deal payload the API expects. */
function toDealPayload(d: FormData, manual: boolean): Partial<Deal> {
  return {
    name: d.name,
    organization_id: Number(d.organization_id),
    primary_contact_id: Number(d.primary_contact_id),
    stage: d.stage,
    value: dollarsToCents(Number(d.value_dollars)),
    probability: Number(d.probability),
    probability_is_manual: manual,
    close_date: d.close_date || null,
  };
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
    defaultValues: dealDefaults(initial, lockedStage, lockedOrgId),
  });

  const selectedOrg = useWatch({ control, name: "organization_id" });
  const stage = useWatch({ control, name: "stage" }) as Stage;

  // Whether the user has hand-edited the probability. For a new deal this is
  // the single source of truth for "set by hand" (§1.4); until it is set, the
  // probability follows the selected stage's default.
  const probabilityTouched = useRef(Boolean(initial?.probability_is_manual));

  // On a stage change in a NEW deal, follow the stage default — unless the user
  // has hand-edited the probability, in which case their value is kept.
  useEffect(() => {
    if (initial) return; // editing: don't override the user
    if (!probabilityTouched.current) {
      setValue("probability", DEFAULT_PROBABILITY[stage]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const orgContacts = contacts.filter((c) => c.organization_id === Number(selectedOrg));

  return (
    <form
      onSubmit={handleSubmit((d) => {
        const manual = resolveManual(initial, Number(d.probability), probabilityTouched.current);
        return onSubmit(toDealPayload(d, manual));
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
          {errors.organization_id && <div className="err">{errors.organization_id.message}</div>}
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
          {(() => {
            const reg = register("probability");
            return (
              <input
                id="d-prob"
                type="number"
                min={0}
                max={100}
                {...reg}
                onChange={(e) => {
                  // The user is hand-setting the probability (§1.4).
                  probabilityTouched.current = true;
                  reg.onChange(e);
                }}
              />
            );
          })()}
          {errors.probability && <div className="err">{errors.probability.message}</div>}
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="d-value">Value (USD)</label>
          <input id="d-value" type="number" min={0} step="0.01" {...register("value_dollars")} />
          {errors.value_dollars && <div className="err">{errors.value_dollars.message}</div>}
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
