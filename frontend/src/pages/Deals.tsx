import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { type ColumnDef, createColumnHelper } from "@tanstack/react-table";
import { api } from "../lib/api";
import type { Contact, Deal, Organization } from "../lib/types";
import { DataTable } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { Modal } from "../components/Modal";
import { DealForm } from "../components/forms/DealForm";
import { LateTag, StageBadge } from "../components/Badge";
import { formatUSDWhole } from "../lib/money";
import { formatDate } from "../lib/format";
import { useInvalidateAll } from "../lib/hooks";

const col = createColumnHelper<Deal>();

export default function Deals() {
  const navigate = useNavigate();
  const invalidate = useInvalidateAll();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Deal | null>(null);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ["deals"],
    queryFn: () => api.deals(),
  });
  const { data: orgs = [] } = useQuery({
    queryKey: ["organizations"],
    queryFn: () => api.organizations(),
  });
  const { data: contacts = [] } = useQuery({
    queryKey: ["contacts", "all"],
    queryFn: () => api.contacts(),
  });

  const orgName = useMemo(() => {
    const m = new Map<number, string>();
    orgs.forEach((o: Organization) => m.set(o.id, o.name));
    return m;
  }, [orgs]);

  const createM = useMutation({
    mutationFn: (d: Partial<Deal>) => api.createDeal(d),
    onSuccess: invalidate,
  });
  const updateM = useMutation({
    mutationFn: ({ id, d }: { id: number; d: Partial<Deal> }) =>
      api.updateDeal(id, d),
    onSuccess: invalidate,
  });

  const columns = useMemo<ColumnDef<Deal, unknown>[]>(
    () =>
      [
        col.accessor("name", {
          header: "Deal",
          cell: (c) => (
            <span
              className="linklike"
              onClick={() => navigate(`/deals/${c.row.original.id}`)}
            >
              {c.getValue()}
              {c.row.original.is_late && (
                <>
                  {" "}
                  <LateTag />
                </>
              )}
            </span>
          ),
        }),
        col.accessor("organization_id", {
          header: "Organization",
          cell: (c) => orgName.get(c.getValue() as number) ?? "—",
        }),
        col.accessor("stage", {
          header: "Stage",
          cell: (c) => <StageBadge stage={c.row.original.stage} />,
        }),
        col.accessor("value", {
          header: "Value",
          cell: (c) => <span className="mono">{formatUSDWhole(c.getValue() as number)}</span>,
        }),
        col.accessor("probability", {
          header: "Prob.",
          cell: (c) => <span className="mono">{c.getValue() as number}%</span>,
        }),
        col.accessor("close_date", {
          header: "Close date",
          cell: (c) => formatDate(c.getValue() as string | null),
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
      ] as ColumnDef<Deal, unknown>[],
    [navigate, orgName],
  );

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Deals</h1>
          <p>Potential sales, with stage, value and close date.</p>
        </div>
        <div className="head-actions">
          <button className="btn primary" onClick={() => setAdding(true)}>
            + New deal
          </button>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="search"
          placeholder="Search deals…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search deals"
        />
      </div>

      {isLoading ? (
        <div className="loading">Loading…</div>
      ) : isError ? (
        <div className="errorbox">Couldn't load deals.</div>
      ) : (
        <DataTable
          data={data}
          columns={columns}
          globalFilter={search}
          rowClassName={(d) => (d.is_late ? "late-row" : undefined)}
          emptyMessage="No deals found."
        />
      )}

      {adding && (
        <Modal title="New deal" onClose={() => setAdding(false)} wide>
          <DealForm
            organizations={orgs}
            contacts={contacts as Contact[]}
            onCancel={() => setAdding(false)}
            onSubmit={async (d) => {
              await createM.mutateAsync(d);
              setAdding(false);
            }}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit deal" onClose={() => setEditing(null)} wide>
          <DealForm
            initial={editing}
            organizations={orgs}
            contacts={contacts as Contact[]}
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
          recordKind="deal"
          recordName={deleting.name}
          cascadeNote="Its activities will be removed too."
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await api.deleteDeal(deleting.id);
            invalidate();
          }}
        />
      )}
    </>
  );
}
