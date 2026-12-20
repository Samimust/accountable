import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { contactSchema, type ContactForm as FormData } from "../../lib/schemas";
import type { Contact, Organization } from "../../lib/types";

interface Props {
  initial?: Contact;
  organizations: Organization[];
  lockedOrgId?: number;
  onSubmit: (data: Partial<Contact>) => Promise<void>;
  onCancel: () => void;
}

/** Form defaults for a new or existing contact. */
function contactDefaults(initial: Contact | undefined, lockedOrgId: number | undefined): FormData {
  return {
    name: initial?.name ?? "",
    email: initial?.email ?? "",
    phone: initial?.phone ?? "",
    job_title: initial?.job_title ?? "",
    organization_id: initial?.organization_id ?? lockedOrgId ?? ("" as unknown as number),
    status: initial?.status ?? "lead",
  };
}

/** Map validated form fields to the contact payload, blanks as null. */
function toContactPayload(d: FormData): Partial<Contact> {
  return {
    ...d,
    email: d.email || null,
    phone: d.phone || null,
    job_title: d.job_title || null,
  };
}

export function ContactForm({ initial, organizations, lockedOrgId, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(initial, lockedOrgId),
  });

  return (
    <form onSubmit={handleSubmit((d) => onSubmit(toContactPayload(d)))}>
      <div className="field">
        <label htmlFor="c-name">Name</label>
        <input id="c-name" {...register("name")} />
        {errors.name && <div className="err">{errors.name.message}</div>}
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="c-email">Email</label>
          <input id="c-email" {...register("email")} />
          {errors.email && <div className="err">{errors.email.message}</div>}
        </div>
        <div className="field">
          <label htmlFor="c-phone">Phone</label>
          <input id="c-phone" {...register("phone")} />
        </div>
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="c-title">Job title</label>
          <input id="c-title" {...register("job_title")} />
        </div>
        <div className="field">
          <label htmlFor="c-status">Status</label>
          <select id="c-status" {...register("status")}>
            <option value="lead">Lead</option>
            <option value="qualified">Qualified</option>
            <option value="customer">Customer</option>
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-org">Organization</label>
        <select id="c-org" {...register("organization_id")} disabled={!!lockedOrgId}>
          <option value="">Select an organization…</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
        {errors.organization_id && <div className="err">{errors.organization_id.message}</div>}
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
