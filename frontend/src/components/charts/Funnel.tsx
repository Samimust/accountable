import type { FunnelPoint } from "../../lib/charts";
import { STAGE_COLOR, type Stage } from "../../lib/stages";
import { formatUSDCompact } from "../../lib/money";

// A tapering funnel: each band's width is proportional to its stage value as a
// share of the widest (first) stage. Drawn as stacked trapezoids in SVG.
export function Funnel({ data }: { data: FunnelPoint[] }) {
  const W = 320;
  const H = 196;
  const bandH = H / data.length;
  const gap = 2;
  const maxHalf = 150; // half-width of the top band

  // half-width at the top of each band (and the next band's top is the bottom).
  const halves = data.map((d) => (maxHalf * d.pct) / 100);
  // The band after the last tapers to a neck ~20% of the last band's width.
  const neck = halves.length ? Math.max(halves[halves.length - 1] * 0.65, 14) : 14;

  const center = W / 2;

  return (
    <div className="funnel">
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Sales funnel by open value"
        style={{ flex: "none" }}
      >
        {data.map((d, i) => {
          const topY = i * bandH + gap / 2;
          const botY = (i + 1) * bandH - gap / 2;
          const topHalf = halves[i];
          const botHalf = i + 1 < halves.length ? halves[i + 1] : neck;
          const points = [
            `${center - topHalf},${topY}`,
            `${center + topHalf},${topY}`,
            `${center + botHalf},${botY}`,
            `${center - botHalf},${botY}`,
          ].join(" ");
          return (
            <g key={d.stage}>
              <polygon points={points} fill={STAGE_COLOR[d.stage as Stage]} />
              <text
                x={center}
                y={topY + bandH / 2 + 4}
                fontFamily="JetBrains Mono, monospace"
                fontSize={13}
                fontWeight={600}
                fill="var(--funnel-label)"
                textAnchor="middle"
              >
                {formatUSDCompact(Math.round(d.value * 100))}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="rows">
        {data.map((d) => (
          <div className="fr" key={d.stage}>
            <span className="sw" style={{ background: STAGE_COLOR[d.stage as Stage] }} />
            <span className="nm">{d.stage}</span>
            <span className="vl mono">{formatUSDCompact(Math.round(d.value * 100))}</span>
            <span className="pc">{d.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}
