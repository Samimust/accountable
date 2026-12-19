import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { StageBadge, StatusBadge, LateTag } from "../components/Badge";
import { formatUSDWhole } from "../lib/money";
import { formatDate } from "../lib/format";

export default function OrganizationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const orgId = Number(id);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["organization", orgId],
    queryFn: () => api.organization(orgId),
  });

  if (isLoading) return <div className="loading">Loading…</div>;
  if (isError || !data) return <div className="errorbox">Couldn't load this organization.</div>;

  return (
    <>
      <span className="backlink" onClick={() => navigate("/organizations")}>
        ← Organizations
      </span>
      <div className="pagehead">
        <div>
          <h1>{data.name}</h1>
          <p>{data.industry || "—"}</p>
        </div>
      </div>

      <div className="detail-grid">
        <div className="panel">
          <h2 className="section-title">Details</h2>
          <dl className="kv">
            <dt>Website</dt>
            <dd>{data.website || "—"}</dd>
            <dt>Industry</dt>
            <dd>{data.industry || "—"}</dd>
            <dt>Notes</dt>
            <dd>{data.notes || "—"}</dd>
          </dl>
        </div>

        <div className="panel">
          <h2 className="section-title">Contacts ({data.contacts.length})</h2>
          {data.contacts.length === 0 ? (
            <div className="empty">No contacts.</div>
          ) : (
            <ul className="timeline">
              {data.contacts.map((c) => (
                <li key={c.id}>
                  <div className="txt" style={{ flex: 1 }}>
                    <span
                      className="linklike"
                      onClick={() => navigate(`/contacts/${c.id}`)}
                    >
                      {c.name}
                    </span>
                    <div className="when">{c.job_title || "—"}</div>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="panel" style={{ marginTop: 16 }}>
        <h2 className="section-title">Deals ({data.deals.length})</h2>
        {data.deals.length === 0 ? (
          <div className="empty">No deals.</div>
        ) : (
          <ul className="timeline">
            {data.deals.map((d) => (
              <li key={d.id}>
                <div className="txt" style={{ flex: 1 }}>
                  <span
                    className="linklike"
                    onClick={() => navigate(`/deals/${d.id}`)}
                  >
                    {d.name}
                  </span>
                  {d.is_late && (
                    <>
                      {" "}
                      <LateTag />
                    </>
                  )}
                  <div className="when">Closes {formatDate(d.close_date)}</div>
                </div>
                <StageBadge stage={d.stage} />
                <span className="mono" style={{ fontWeight: 600, minWidth: 90, textAlign: "right" }}>
                  {formatUSDWhole(d.value)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
