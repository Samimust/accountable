import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { StatusBadge, StageBadge, LateTag } from "../components/Badge";
import { Timeline } from "../components/Timeline";
import { Modal } from "../components/Modal";
import { ActivityForm } from "../components/forms/ActivityForm";
import { DeleteDialog } from "../components/DeleteDialog";
import { formatUSDWhole } from "../lib/money";
import type { Activity } from "../lib/types";
import { useInvalidateAll } from "../lib/hooks";

export default function ContactDetail() {
  const { id } = useParams();
  const { labelForUser } = useAuth();
  const invalidate = useInvalidateAll();
  const contactId = Number(id);
  const [logging, setLogging] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [deletingActivity, setDeletingActivity] = useState<Activity | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["contact", contactId],
    queryFn: () => api.contact(contactId),
  });

  if (isLoading) return <div className="loading">Loading…</div>;
  if (isError || !data) return <div className="errorbox">Couldn't load this contact.</div>;

  return (
    <>
      <Link className="backlink" to="/contacts">
        ← Contacts
      </Link>
      <div className="pagehead">
        <div>
          <h1>{data.name}</h1>
          <p>{data.job_title || "—"}</p>
        </div>
        <div className="head-actions">
          <button className="btn primary" onClick={() => setLogging(true)}>
            Log activity
          </button>
        </div>
      </div>

      <div className="detail-grid">
        <div className="panel">
          <h2 className="section-title">Details</h2>
          <dl className="kv">
            <dt>Status</dt>
            <dd>
              <StatusBadge status={data.status} />
            </dd>
            <dt>Email</dt>
            <dd>{data.email || "—"}</dd>
            <dt>Phone</dt>
            <dd>{data.phone || "—"}</dd>
            <dt>Organization</dt>
            <dd>
              {data.organization ? (
                <Link className="linklike" to={`/organizations/${data.organization.id}`}>
                  {data.organization.name}
                </Link>
              ) : (
                "—"
              )}
            </dd>
            <dt>Added by</dt>
            <dd data-testid="added-by">{labelForUser(data.created_by)}</dd>
          </dl>

          <h2 className="section-title" style={{ marginTop: 18 }}>
            Deals ({data.deals.length})
          </h2>
          {data.deals.length === 0 ? (
            <div className="empty">No deals.</div>
          ) : (
            <ul className="timeline">
              {data.deals.map((d) => (
                <li key={d.id}>
                  <div className="txt" style={{ flex: 1 }}>
                    <Link className="linklike" to={`/deals/${d.id}`}>
                      {d.name}
                    </Link>
                    {d.is_late && (
                      <>
                        {" "}
                        <LateTag />
                      </>
                    )}
                  </div>
                  <StageBadge stage={d.stage} />
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {formatUSDWhole(d.value)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel">
          <h2 className="section-title">Timeline</h2>
          <Timeline
            items={data.timeline}
            onEdit={(a) => setEditingActivity(a)}
            onDelete={(a) => setDeletingActivity(a)}
          />
        </div>
      </div>

      {logging && (
        <Modal title="Log activity" onClose={() => setLogging(false)}>
          <ActivityForm
            contactId={contactId}
            onCancel={() => setLogging(false)}
            onSubmit={async (d) => {
              await api.createActivity(d);
              invalidate();
              setLogging(false);
            }}
          />
        </Modal>
      )}
      {editingActivity && (
        <Modal title="Edit activity" onClose={() => setEditingActivity(null)}>
          <ActivityForm
            initial={editingActivity}
            onCancel={() => setEditingActivity(null)}
            onSubmit={async (d) => {
              await api.updateActivity(editingActivity.id, d);
              invalidate();
              setEditingActivity(null);
            }}
          />
        </Modal>
      )}
      {deletingActivity && (
        <DeleteDialog
          recordKind="activity"
          recordName={deletingActivity.description}
          onClose={() => setDeletingActivity(null)}
          onConfirm={async () => {
            await api.deleteActivity(deletingActivity.id);
            invalidate();
          }}
        />
      )}
    </>
  );
}
