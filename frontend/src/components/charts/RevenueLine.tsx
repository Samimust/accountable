import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RevenuePoint } from "../../lib/charts";

// SVG presentation attributes accept CSS custom properties, so the axes,
// gridlines and area follow the theme without any JS colour computation.
const AXIS = "var(--ink-faint)";
const GREEN = "var(--green-ink)";
const GRID = "var(--neutral)";

function money(v: number): string {
  if (v >= 1000) return `$${(v / 1000).toFixed(0)}k`;
  return `$${v}`;
}

export function RevenueLine({ data }: { data: RevenuePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={GREEN} stopOpacity={0.35} />
            <stop offset="1" stopColor={GREEN} stopOpacity={0} />
          </linearGradient>
        </defs>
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
          width={48}
          tickFormatter={money}
        />
        <Tooltip
          formatter={(v: number) => [money(v), "Revenue"]}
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
        <Area
          type="monotone"
          dataKey="revenue"
          stroke={GREEN}
          strokeWidth={2.5}
          fill="url(#revFill)"
          dot={false}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
