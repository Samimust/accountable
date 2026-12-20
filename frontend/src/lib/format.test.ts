import { describe, it, expect } from "vitest";
import { formatDate, formatDateTime, daysUntil, followUpLabel, isOverdue } from "./format";

// A fixed reference "today" keeps the relative-date helpers deterministic.
const today = new Date(2026, 5, 15); // 2026-06-15, local

describe("formatDate", () => {
  it("renders a dash for null", () => {
    expect(formatDate(null)).toBe("—");
  });

  it("formats a date-only ISO string in local time", () => {
    expect(formatDate("2026-06-15")).toBe("Jun 15, 2026");
  });

  it("formats a full ISO timestamp", () => {
    expect(formatDate("2026-01-02T08:30:00")).toBe("Jan 2, 2026");
  });
});

describe("formatDateTime", () => {
  it("includes date and time", () => {
    const s = formatDateTime("2026-06-15T14:05:00");
    expect(s).toContain("Jun 15, 2026");
    expect(s).toContain("05");
  });
});

describe("daysUntil", () => {
  it("is zero for today", () => {
    expect(daysUntil("2026-06-15", today)).toBe(0);
  });

  it("is positive for a future date", () => {
    expect(daysUntil("2026-06-18", today)).toBe(3);
  });

  it("is negative for a past date", () => {
    expect(daysUntil("2026-06-10", today)).toBe(-5);
  });

  it("ignores the time part of the argument", () => {
    expect(daysUntil("2026-06-16T23:59:59", today)).toBe(1);
  });
});

describe("followUpLabel", () => {
  it("names today, tomorrow and yesterday", () => {
    expect(followUpLabel("2026-06-15", today)).toBe("Today");
    expect(followUpLabel("2026-06-16", today)).toBe("Tomorrow");
    expect(followUpLabel("2026-06-14", today)).toBe("Yesterday");
  });

  it("counts days ahead and overdue days", () => {
    expect(followUpLabel("2026-06-18", today)).toBe("In 3 days");
    expect(followUpLabel("2026-06-12", today)).toBe("3 days overdue");
  });
});

describe("isOverdue", () => {
  it("is true only before today", () => {
    expect(isOverdue("2026-06-14", today)).toBe(true);
    expect(isOverdue("2026-06-15", today)).toBe(false);
    expect(isOverdue("2026-06-16", today)).toBe(false);
  });
});
