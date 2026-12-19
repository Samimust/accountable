import type { Deal } from "./types";
import { DEFAULT_PROBABILITY, OPEN_STAGES, type Stage } from "./stages";

export interface ColumnTotals {
  count: number;
  value: number; // cents
  expected: number; // cents
}

/** Expected revenue for a set of deals: Σ value×probability/100, open only. */
export function expectedRevenue(deals: Deal[]): number {
  let total = 0;
  for (const d of deals) {
    if (!OPEN_STAGES.includes(d.stage)) continue;
    total += Math.round((d.value * d.probability) / 100);
  }
  return total;
}

export function openValue(deals: Deal[]): number {
  return deals
    .filter((d) => OPEN_STAGES.includes(d.stage))
    .reduce((sum, d) => sum + d.value, 0);
}

/** Totals for one column (one open stage). */
export function columnTotals(deals: Deal[]): ColumnTotals {
  return {
    count: deals.length,
    value: deals.reduce((s, d) => s + d.value, 0),
    expected: expectedRevenue(deals),
  };
}

/** Group open deals by stage, each sorted by board_position ascending. */
export function groupByStage(deals: Deal[]): Record<Stage, Deal[]> {
  const groups = {} as Record<Stage, Deal[]>;
  for (const stage of OPEN_STAGES) groups[stage] = [];
  for (const d of deals) {
    if (OPEN_STAGES.includes(d.stage)) groups[d.stage].push(d);
  }
  for (const stage of OPEN_STAGES) {
    groups[stage].sort((a, b) => a.board_position - b.board_position);
  }
  return groups;
}

/** Board-wide totals across the open columns. */
export function boardTotals(deals: Deal[]): ColumnTotals {
  const open = deals.filter((d) => OPEN_STAGES.includes(d.stage));
  return columnTotals(open);
}

/** The board_position that drops a card at `index` within a column, given the
 * column's deals sorted by position. Uses midpoints so other cards don't move. */
export function positionForDrop(sorted: Deal[], index: number): number {
  const GAP = 1000;
  if (sorted.length === 0) return GAP;
  if (index <= 0) return sorted[0].board_position - GAP;
  if (index >= sorted.length)
    return sorted[sorted.length - 1].board_position + GAP;
  const before = sorted[index - 1].board_position;
  const after = sorted[index].board_position;
  return (before + after) / 2;
}

/** The probability a deal takes when moved to a new stage (manual flag false). */
export function probabilityForStage(stage: Stage): number {
  return DEFAULT_PROBABILITY[stage];
}
