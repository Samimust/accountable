import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DealsPoint } from "../../lib/charts";

// SVG presentation attributes accept CSS custom properties, so the axes,
// gridlines and bars follow the theme without any JS colour computation.
const AXIS = "var(--ink-faint)";
const GREEN = "var(--green-ink)";
const GRID = "var(--neutral)";

export function DealsBar({ data }: { data: DealsPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis
          dataKey="short"
          tick={{ fill: AXIS, fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: AXIS, fontSize: 10, fontFamily: "JetBrains Mono" }}
          axisLine={false}
          tickLine={false}
          width={28}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ fill: "rgba(7,59,76,.04)" }}
          formatter={(v: number) => [v, "Deals won"]}
          labelFormatter={(_l, p) => p?.[0]?.payload?.label ?? ""}
          contentStyle={{
            borderRadius: 10,
            border: "none",
            background: "var(--panel)",
            color: "var(--ink)",
            boxShadow: "0 6px 24px rgba(7,59,76,.12)",
            fontSize: 12,
          }}
        />
        <Bar dataKey="deals" fill={GREEN} radius={[4, 4, 0, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}
