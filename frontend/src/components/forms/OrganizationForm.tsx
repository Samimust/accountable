import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { organizationSchema, type OrganizationForm as FormData } from "../../lib/schemas";
import type { Organization } from "../../lib/types";

interface Props {
  initial?: Organization;
  onSubmit: (data: Partial<Organization>) => Promise<void>;
  onCancel: () => void;
}

export function OrganizationForm({ initial, onSubmit, onCancel }: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: initial?.name ?? "",
      website: initial?.website ?? "",
      industry: initial?.industry ?? "",
      notes: initial?.notes ?? "",
    },
  });

  return (
    <form onSubmit={handleSubmit((d) => onSubmit(d))}>
      <div className="field">
        <label htmlFor="org-name">Name</label>
        <input id="org-name" {...register("name")} />
        {errors.name && <div className="err">{errors.name.message}</div>}
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="org-website">Website</label>
          <input id="org-website" {...register("website")} />
        </div>
        <div className="field">
          <label htmlFor="org-industry">Industry</label>
          <input id="org-industry" {...register("industry")} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="org-notes">Notes</label>
        <textarea id="org-notes" {...register("notes")} />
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
