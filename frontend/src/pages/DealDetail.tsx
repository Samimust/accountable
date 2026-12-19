import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { StageBadge, LateTag } from "../components/Badge";
import { Timeline } from "../components/Timeline";
import { Modal } from "../components/Modal";
import { ActivityForm } from "../components/forms/ActivityForm";
import { DeleteDialog } from "../components/DeleteDialog";
import { formatUSDWhole } from "../lib/money";
import { formatDate } from "../lib/format";
import { STAGES, type Stage } from "../lib/stages";
import type { Activity } from "../lib/types";
import { useInvalidateAll } from "../lib/hooks";

export default function DealDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const invalidate = useInvalidateAll();
  const dealId = Number(id);
  const [logging, setLogging] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [deletingActivity, setDeletingActivity] = useState<Activity | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["deal", dealId],
    queryFn: () => api.deal(dealId),
  });

  if (isLoading) return <div className="loading">Loading…</div>;
  if (isError || !data) return <div className="errorbox">Couldn't load this deal.</div>;

  async function changeStage(stage: Stage) {
    await api.updateDeal(dealId, { stage });
    invalidate();
  }

  return (
    <>
      <span className="backlink" onClick={() => navigate("/deals")}>
        ← Deals
      </span>
      <div className="pagehead">
        <div>
          <h1>
            {data.name} {data.is_late && <LateTag />}
          </h1>
          <p>
            {data.organization?.name}
            {data.primary_contact ? ` · ${data.primary_contact.name}` : ""}
          </p>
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
            <dt>Stage</dt>
            <dd>
              <StageBadge stage={data.stage} />
            </dd>
            <dt>Value</dt>
            <dd className="mono">{formatUSDWhole(data.value)}</dd>
            <dt>Probability</dt>
            <dd className="mono">
              {data.probability}%{data.probability_is_manual ? " (manual)" : ""}
            </dd>
            <dt>Close date</dt>
            <dd>{formatDate(data.close_date)}</dd>
            <dt>Organization</dt>
            <dd>
              {data.organization ? (
                <span
                  className="linklike"
                  onClick={() => navigate(`/organizations/${data.organization!.id}`)}
                >
                  {data.organization.name}
                </span>
              ) : (
                "—"
              )}
            </dd>
            <dt>Contact</dt>
            <dd>
              {data.primary_contact ? (
                <span
                  className="linklike"
                  onClick={() => navigate(`/contacts/${data.primary_contact!.id}`)}
                >
                  {data.primary_contact.name}
                </span>
              ) : (
                "—"
              )}
            </dd>
          </dl>

          <h2 className="section-title" style={{ marginTop: 18 }}>
            Change stage
          </h2>
          <div className="filter-tabs" style={{ flexWrap: "wrap" }}>
            {STAGES.map((s) => (
              <button
                key={s}
                className={data.stage === s ? "active" : undefined}
                onClick={() => changeStage(s)}
                disabled={data.stage === s}
              >
                {s}
              </button>
            ))}
          </div>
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
            dealId={dealId}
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
