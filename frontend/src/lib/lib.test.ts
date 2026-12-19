import { describe, it, expect } from "vitest";
import {
  centsToDollars,
  dollarsToCents,
  formatUSD,
  formatUSDWhole,
  formatUSDCompact,
} from "./money";
import { blockerList, blockerMessage } from "./blockers";
import {
  boardTotals,
  columnTotals,
  expectedRevenue,
  groupByStage,
  positionForDrop,
} from "./pipeline";
import { funnelSeries, revenueSeries, dealsSeries } from "./charts";
import type { Deal, MonthBucket, FunnelStage } from "./types";

function deal(p: Partial<Deal>): Deal {
  return {
    id: 1,
    name: "d",
    organization_id: 1,
    primary_contact_id: 1,
    stage: "New",
    value: 0,
    probability: 0,
    probability_is_manual: false,
    close_date: null,
    board_position: 0,
    is_late: false,
    created_at: "",
    updated_at: "",
    ...p,
  };
}

describe("money", () => {
  it("converts cents <-> dollars", () => {
    expect(centsToDollars(12345)).toBe(123.45);
    expect(dollarsToCents(123.45)).toBe(12345);
    // round-trip is exact for 2dp values
    expect(dollarsToCents(centsToDollars(99999))).toBe(99999);
  });

  it("formats USD with its currency", () => {
    expect(formatUSD(123456)).toBe("$1,234.56");
    expect(formatUSDWhole(123456)).toBe("$1,235");
    expect(formatUSDCompact(8420000)).toBe("$84.2k");
    expect(formatUSDCompact(5000000)).toBe("$50k");
  });
});

describe("blocker copy", () => {
  it("lists blockers in plain English", () => {
    expect(blockerList([{ type: "contacts", count: 3 }])).toBe("3 contacts");
    expect(blockerList([{ type: "deals", count: 1 }])).toBe("1 deal");
    expect(
      blockerList([
        { type: "contacts", count: 3 },
        { type: "deals", count: 2 },
      ]),
    ).toBe("3 contacts and 2 deals");
  });

  it("builds the dialog message", () => {
    const msg = blockerMessage("organization", [
      { type: "contacts", count: 2 },
      { type: "deals", count: 1 },
    ]);
    expect(msg).toContain("organization");
    expect(msg).toContain("2 contacts and 1 deal");
    expect(msg).toContain("Reassign or delete those first");
  });
});

describe("pipeline totals", () => {
  const deals = [
    deal({ stage: "New", value: 100000, probability: 10 }),
    deal({ stage: "New", value: 200000, probability: 10 }),
    deal({ stage: "Qualified", value: 40000, probability: 25 }),
    deal({ stage: "Won", value: 999999, probability: 100 }),
    deal({ stage: "Lost", value: 999999, probability: 0 }),
  ];

  it("expected revenue counts open deals only", () => {
    // 10000 + 20000 + 10000 = 40000
    expect(expectedRevenue(deals)).toBe(40000);
  });

  it("column totals", () => {
    const t = columnTotals([deals[0], deals[1]]);
    expect(t.count).toBe(2);
    expect(t.value).toBe(300000);
    expect(t.expected).toBe(30000);
  });

  it("board totals exclude Won/Lost", () => {
    const t = boardTotals(deals);
    expect(t.value).toBe(340000); // open values only
    expect(t.expected).toBe(40000);
  });

  it("totals recompute when a card moves to another stage", () => {
    const moved = deals.map((d, i) =>
      i === 0 ? deal({ ...d, stage: "Negotiation", probability: 75 }) : d,
    );
    // New now holds only the 200000 deal; Negotiation holds 100000@75%.
    const t = boardTotals(moved);
    expect(t.value).toBe(340000); // open value unchanged (same deals)
    // expected: 200000*10% + 40000*25% + 100000*75% = 20000+10000+75000
    expect(t.expected).toBe(105000);
  });
});

describe("groupByStage + positionForDrop", () => {
  it("groups and sorts by board_position", () => {
    const g = groupByStage([
      deal({ id: 1, stage: "New", board_position: 2000 }),
      deal({ id: 2, stage: "New", board_position: 1000 }),
    ]);
    expect(g.New.map((d) => d.id)).toEqual([2, 1]);
  });

  it("computes a midpoint position for an insertion", () => {
    const sorted = [
      deal({ id: 1, board_position: 1000 }),
      deal({ id: 2, board_position: 2000 }),
    ];
    expect(positionForDrop(sorted, 1)).toBe(1500);
    expect(positionForDrop(sorted, 0)).toBe(0); // before first
    expect(positionForDrop(sorted, 2)).toBe(3000); // after last
    expect(positionForDrop([], 0)).toBe(1000);
  });
});

describe("chart shaping", () => {
  const months: MonthBucket[] = [
    { year: 2026, month: 5, label: "May 2026", deals_won: 2, revenue_won: 150000 },
    { year: 2026, month: 6, label: "Jun 2026", deals_won: 3, revenue_won: 250000 },
  ];
  it("revenue series in dollars", () => {
    expect(revenueSeries(months)).toEqual([
      { label: "May 2026", short: "M", revenue: 1500 },
      { label: "Jun 2026", short: "J", revenue: 2500 },
    ]);
  });
  it("deals series", () => {
    expect(dealsSeries(months).map((d) => d.deals)).toEqual([2, 3]);
  });
  it("funnel series with pct of the widest stage", () => {
    const funnel: FunnelStage[] = [
      { stage: "New", value: 1000000 },
      { stage: "Qualified", value: 500000 },
    ];
    const s = funnelSeries(funnel);
    expect(s[0].pct).toBe(100);
    expect(s[1].pct).toBe(50);
    expect(s[0].value).toBe(10000);
  });
});
