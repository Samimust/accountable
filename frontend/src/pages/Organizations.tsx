import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { api } from "../lib/api";
import type { Organization } from "../lib/types";
import { DataTable } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { Modal } from "../components/Modal";
import { OrganizationForm } from "../components/forms/OrganizationForm";
import { useInvalidateAll } from "../lib/hooks";

const col = createColumnHelper<Organization>();

export default function Organizations() {
  const navigate = useNavigate();
  const invalidate = useInvalidateAll();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Organization | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.organizations(),
  });

  const createM = useMutation({
    mutationFn: (d: Partial<Organization>) => api.createOrganization(d),
    onSuccess: invalidate,
  });
  const updateM = useMutation({
    mutationFn: ({ id, d }: { id: number; d: Partial<Organization> }) =>
      api.updateOrganization(id, d),
    onSuccess: invalidate,
  });

  const columns = useMemo<ColumnDef<Organization, unknown>[]>(
    () =>
      [
        col.accessor("name", {
          header: "Name",
          cell: (c) => (
            <span
              className="linklike"
              onClick={() => navigate(`/organizations/${c.row.original.id}`)}
            >
              {c.getValue()}
            </span>
          ),
        }),
        col.accessor("industry", {
          header: "Industry",
          cell: (c) => c.getValue() || "—",
        }),
        col.accessor("website", {
          header: "Website",
          cell: (c) => c.getValue() || "—",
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
      ] as ColumnDef<Organization, unknown>[],
    [navigate],
  );

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Organizations</h1>
          <p>The companies we do business with.</p>
        </div>
        <div className="head-actions">
          <button className="btn primary" onClick={() => setAdding(true)}>
            + New organization
          </button>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search organizations…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search organizations"
        />
      </div>

      {isLoading ? (
        <div className="loading">Loading…</div>
      ) : isError ? (
        <div className="errorbox">Couldn't load organizations.</div>
      ) : (
        <DataTable
          data={data}
          columns={columns}
          globalFilter={search}
          emptyMessage="No organizations found."
        />
      )}

      {adding && (
        <Modal title="New organization" onClose={() => setAdding(false)}>
          <OrganizationForm
            onCancel={() => setAdding(false)}
            onSubmit={async (d) => {
              await createM.mutateAsync(d);
              setAdding(false);
            }}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit organization" onClose={() => setEditing(null)}>
          <OrganizationForm
            initial={editing}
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
          recordKind="organization"
          recordName={deleting.name}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api.deleteOrganization(deleting.id);
            invalidate();
          }}
        />
      )}
    </>
  );
}
