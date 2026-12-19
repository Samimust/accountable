import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { api } from "../lib/api";
import type { Contact, ContactStatus, Organization } from "../lib/types";
import { DataTable } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { Modal } from "../components/Modal";
import { ContactForm } from "../components/forms/ContactForm";
import { StatusBadge } from "../components/Badge";
import { useInvalidateAll } from "../lib/hooks";

const col = createColumnHelper<Contact>();

const STATUS_TABS: (ContactStatus | "all")[] = [
  "all",
  "lead",
  "qualified",
  "customer",
];

export default function Contacts() {
  const navigate = useNavigate();
  const invalidate = useInvalidateAll();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ContactStatus | "all">("all");
  const [editing, setEditing] = useState<Contact | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["contacts", status],
    queryFn: () =>
      api.contacts({ status: status === "all" ? undefined : status }),
  });
  const { data: orgs = [] } = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.organizations(),
  });
  const orgName = useMemo(() => {
    const m = new Map<number, string>();
    orgs.forEach((o: Organization) => m.set(o.id, o.name));
    return m;
  }, [orgs]);

  const createM = useMutation({
    mutationFn: (d: Partial<Contact>) => api.createContact(d),
    onSuccess: invalidate,
  });
  const updateM = useMutation({
    mutationFn: ({ id, d }: { id: number; d: Partial<Contact> }) =>
      api.updateContact(id, d),
    onSuccess: invalidate,
  });

  const columns = useMemo<ColumnDef<Contact, unknown>[]>(
    () =>
      [
        col.accessor("name", {
          header: "Name",
          cell: (c) => (
            <span
              className="linklike"
              onClick={() => navigate(`/contacts/${c.row.original.id}`)}
            >
              {c.getValue()}
            </span>
          ),
        }),
        col.accessor("job_title", {
          header: "Title",
          cell: (c) => c.getValue() || "—",
        }),
        col.accessor("organization_id", {
          header: "Organization",
          cell: (c) => orgName.get(c.getValue() as number) ?? "—",
        }),
        col.accessor("email", {
          header: "Email",
          cell: (c) => c.getValue() || "—",
        }),
        col.accessor("status", {
          header: "Status",
          cell: (c) => <StatusBadge status={c.getValue() as ContactStatus} />,
        }),
        col.display({
          id: "actions",
          header: () => <span>Actions</span>,
          enableSorting: false,
          cell: (c) => (
            <div className="row-actions">
              <button
                className="btn subtle btn-sm"
                onClick={() => setEditing(c.row.original)}
              >
                Edit
              </button>
              <button
                className="btn subtle btn-sm"
                onClick={() => setDeleting(c.row.original)}
              >
                Delete
              </button>
            </div>
          ),
        }),
      ] as ColumnDef<Contact, unknown>[],
    [navigate, orgName],
  );

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Contacts</h1>
          <p>Leads, qualified contacts and customers.</p>
        </div>
        <div className="head-actions">
          <button className="btn primary" onClick={() => setAdding(true)}>
            + New contact
          </button>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search contacts…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search contacts"
        />
        <div className="filter-tabs" role="tablist" aria-label="Filter by status">
          {STATUS_TABS.map((s) => (
            <button
              key={s}
              className={status === s ? "active" : undefined}
              aria-pressed={status === s}
              onClick={() => setStatus(s)}
            >
              {s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="loading">Loading…</div>
      ) : isError ? (
        <div className="errorbox">Couldn't load contacts.</div>
      ) : (
        <DataTable
          data={data}
          columns={columns}
          globalFilter={search}
          emptyMessage="No contacts found."
        />
      )}

      {adding && (
        <Modal title="New contact" onClose={() => setAdding(false)}>
          <ContactForm
            organizations={orgs}
            onCancel={() => setAdding(false)}
            onSubmit={async (d) => {
              await createM.mutateAsync(d);
              setAdding(false);
            }}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit contact" onClose={() => setEditing(null)}>
          <ContactForm
            initial={editing}
            organizations={orgs}
            onCancel={() => setEditing(null)}
            onSubmit={async (d) => {
              await updateM.mutateAsync({ id: editing.id, d });
              setEditing(null);
            }}
          />
        </Modal>
      )}
      {deleting && (
        <DeleteDialog
          recordKind="contact"
          recordName={deleting.name}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api.deleteContact(deleting.id);
            invalidate();
          }}
        />
      )}
    </>
  );
}
