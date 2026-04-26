"use client";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

const PALETTE = [
  "#8AB4FF",
  "#A78BFA",
  "#34D399",
  "#FBBF24",
  "#F472B6",
  "#60A5FA",
  "#FB7185",
  "#22D3EE",
];

const tooltipStyle = {
  background: "rgb(20 24 34)",
  border: "1px solid rgb(38 44 60)",
  borderRadius: 8,
  fontSize: 12,
};

export function DailyStackedArea({
  data,
  keys,
}: {
  data: Array<Record<string, string | number>>;
  keys: string[];
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="2 2" stroke="rgb(38 44 60)" />
        <XAxis dataKey="day" stroke="rgb(156 163 175)" fontSize={11} />
        <YAxis stroke="rgb(156 163 175)" fontSize={11} tickFormatter={(v) => Intl.NumberFormat("en", { notation: "compact" }).format(v)} />
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
        {keys.map((k, i) => (
          <Area
            key={k}
            type="monotone"
            dataKey={k}
            stackId="1"
            stroke={PALETTE[i % PALETTE.length]}
            fill={PALETTE[i % PALETTE.length]}
            fillOpacity={0.4}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SimpleBar({
  data,
  dataKey,
  nameKey,
  height = 220,
}: {
  data: Array<{ [k: string]: string | number }>;
  dataKey: string;
  nameKey: string;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="2 2" stroke="rgb(38 44 60)" />
        <XAxis dataKey={nameKey} stroke="rgb(156 163 175)" fontSize={11} interval={0} angle={-30} height={60} textAnchor="end" />
        <YAxis stroke="rgb(156 163 175)" fontSize={11} />
        <Tooltip contentStyle={tooltipStyle} />
        <Bar dataKey={dataKey} fill={PALETTE[0]} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ModelPie({
  data,
}: {
  data: Array<{ model: string; cost: number }>;
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="cost"
          nameKey="model"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `$${v.toFixed(4)}`} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function Heatmap({ data }: { data: Array<{ dow: number; hour: number; cnt: number }> }) {
  const grid: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  let max = 0;
  for (const d of data) {
    grid[d.dow][d.hour] = d.cnt;
    if (d.cnt > max) max = d.cnt;
  }
  const dayLabels = ["日", "月", "火", "水", "木", "金", "土"];
  return (
    <div className="overflow-x-auto">
      <table className="border-separate border-spacing-0.5">
        <thead>
          <tr>
            <td />
            {Array.from({ length: 24 }, (_, h) => (
              <th key={h} className="text-[9px] text-subtle font-mono px-0.5 w-5 text-center">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, i) => (
            <tr key={i}>
              <th className="text-[10px] text-subtle font-mono pr-2 text-right">{dayLabels[i]}</th>
              {row.map((v, h) => {
                const intensity = max > 0 ? v / max : 0;
                const bg = `rgba(138, 180, 255, ${0.08 + intensity * 0.85})`;
                return (
                  <td
                    key={h}
                    title={`${dayLabels[i]} ${h}:00 — ${v} calls`}
                    className="w-5 h-5 rounded-sm"
                    style={{ background: v ? bg : "rgb(28 33 46)" }}
                  />
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
