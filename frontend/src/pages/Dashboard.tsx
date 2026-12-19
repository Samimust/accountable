import { useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { shapeDashboard } from "../lib/charts";
import { formatUSDWhole } from "../lib/money";
import { followUpLabel, isOverdue, formatDateTime } from "../lib/format";
import { RevenueLine } from "../components/charts/RevenueLine";
import { DealsBar } from "../components/charts/DealsBar";
import { Funnel } from "../components/charts/Funnel";
import type { Activity } from "../lib/types";
import { useInvalidateAll } from "../lib/hooks";

const ACT_ICON: Record<string, string> = {
  note: "✎",
  call: "✆",
  email: "✉",
  stage_change: "↑",
};

export default function Dashboard() {
  const navigate = useNavigate();
  const invalidate = useInvalidateAll();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.dashboard(),
  });

  const markDone = useMutation({
    mutationFn: (a: Activity) =>
      api.updateActivity(a.id, { follow_up_done: true }),
    onSuccess: invalidate,
  });

  if (isLoading) return <div className="loading">Loading…</div>;
  if (isError || !data) return <div className="errorbox">Couldn't load the dashboard.</div>;

  const shaped = shapeDashboard(data);
  const revenue12mo = data.months.reduce((s, m) => s + m.revenue_won, 0);
  const dealsWon12mo = data.months.reduce((s, m) => s + m.deals_won, 0);
  const followTotal =
    data.follow_ups.overdue_count + data.follow_ups.upcoming_count;
  const follows = [...data.follow_ups.overdue, ...data.follow_ups.upcoming];

  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Dashboard</h1>
          <p>How sales are going, at a glance.</p>
        </div>
        <div className="head-actions">
          <button className="btn ghost" onClick={() => navigate("/deals")}>
            Deals
          </button>
          <button className="btn primary" onClick={() => navigate("/pipeline")}>
            Pipeline
          </button>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="lab">Revenue won · 12 mo</div>
          <div className="val mono">{formatUSDWhole(revenue12mo)}</div>
          <div className="sub">{dealsWon12mo} deals won</div>
        </div>
        <div className="kpi">
          <div className="lab">Open pipeline</div>
          <div className="val mono">{formatUSDWhole(data.open_pipeline_value)}</div>
          <div className="sub">{data.open_deal_count} open deals</div>
        </div>
        <div className="kpi">
          <div className="lab">Expected revenue</div>
          <div className="val mono">{formatUSDWhole(data.expected_revenue)}</div>
          <div className="sub">value × probability</div>
        </div>
        <div className="kpi">
          <div className="lab">Follow-ups due</div>
          <div className="val mono">{followTotal}</div>
          <div className="sub">
            <span className="alert">{data.follow_ups.overdue_count} overdue</span>
            {" · "}
            {data.follow_ups.upcoming_count} upcoming
          </div>
        </div>
      </div>

      <div className="grid charts">
        <div className="panel">
          <div className="ph">
            <div>
              <h2>Revenue won</h2>
              <div className="meta">Trailing 12 months, by close date</div>
            </div>
          </div>
          <RevenueLine data={shaped.revenue} />
        </div>
        <div className="panel">
          <div className="ph">
            <div>
              <h2>Deals won</h2>
              <div className="meta">Per month, trailing 12 months</div>
            </div>
          </div>
          <DealsBar data={shaped.deals} />
        </div>
      </div>

      <div className="grid lower">
        <div className="panel">
          <div className="ph">
            <div>
              <h2>Sales funnel</h2>
              <div className="meta">Open value reaching each stage</div>
            </div>
          </div>
          <Funnel data={shaped.funnel} />
        </div>

        <div className="panel">
          <div className="ph">
            <div>
              <h2>Follow-ups</h2>
              <div className="meta">Due now and coming up</div>
            </div>
          </div>
          {follows.length === 0 ? (
            <div className="empty">No follow-ups due.</div>
          ) : (
            <ul className="tasks">
              {follows.map((a) => {
                const over = isOverdue(a.follow_up_date!);
                return (
                  <li key={a.id}>
                    <button
                      className="ck"
                      aria-label="Mark done"
                      onClick={() => markDone.mutate(a)}
                    />
                    <div className="t">
                      {a.description}
                      <span>
                        {a.related_name ? `${a.related_name} · ` : ""}
                        {a.type}
                      </span>
                    </div>
                    <span className={over ? "pill over" : "pill soon"}>
                      {followUpLabel(a.follow_up_date!)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="ph">
          <div>
            <h2>Recent activity</h2>
            <div className="meta">Newest first</div>
          </div>
        </div>
        {data.recent_activity.length === 0 ? (
          <div className="empty">No activity yet.</div>
        ) : (
          <ul className="act">
            {data.recent_activity.map((a) => (
              <li key={a.id}>
                <div className={`ai ${a.type}`}>{ACT_ICON[a.type] ?? "•"}</div>
                <div>
                  <div className="txt">
                    {a.related_name ? <b>{a.related_name}</b> : null}
                    {a.related_name ? " — " : ""}
                    {a.description}
                  </div>
                  <div className="when">{formatDateTime(a.happened_at)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
