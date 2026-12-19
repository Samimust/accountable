import type { Dashboard, FunnelStage, MonthBucket } from "./types";
import { centsToDollars } from "./money";

export interface RevenuePoint {
  label: string;
  short: string; // month initial for compact axes
  revenue: number; // dollars
}

export interface DealsPoint {
  label: string;
  short: string;
  deals: number;
}

export interface FunnelPoint {
  stage: string;
  value: number; // dollars
  pct: number; // 0–100 of the first (widest) stage
}

function shortMonth(label: string): string {
  return label.slice(0, 1);
}

export function revenueSeries(months: MonthBucket[]): RevenuePoint[] {
  return months.map((m) => ({
    label: m.label,
    short: shortMonth(m.label),
    revenue: centsToDollars(m.revenue_won),
  }));
}

export function dealsSeries(months: MonthBucket[]): DealsPoint[] {
  return months.map((m) => ({
    label: m.label,
    short: shortMonth(m.label),
    deals: m.deals_won,
  }));
}

export function funnelSeries(funnel: FunnelStage[]): FunnelPoint[] {
  // Width is a share of the largest stage, so no band overflows the funnel.
  const top = funnel.reduce((m, f) => Math.max(m, f.value), 0);
  return funnel.map((f) => ({
    stage: f.stage,
    value: centsToDollars(f.value),
    pct: top > 0 ? Math.round((f.value / top) * 100) : 0,
  }));
}

export function shapeDashboard(d: Dashboard) {
  return {
    revenue: revenueSeries(d.months),
    deals: dealsSeries(d.months),
    funnel: funnelSeries(d.funnel),
  };
}
