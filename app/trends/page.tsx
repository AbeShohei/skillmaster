import {
  getDailyCosts,
  getHourlyHeatmap,
  getTopTools,
  getTopAgents,
} from "@/lib/db/queries";
import { DailyStackedArea, SimpleBar, Heatmap } from "@/components/charts";

export const dynamic = "force-dynamic";

function shapeDailyTokens(rows: Array<{ day: string; model: string; input_tokens: number; output_tokens: number }>) {
  const map = new Map<string, Record<string, number | string>>();
  const models = new Set<string>();
  for (const r of rows) {
    models.add(r.model);
    const cur = map.get(r.day) ?? { day: r.day };
    cur[r.model] = ((cur[r.model] as number | undefined) ?? 0) + (r.input_tokens || 0) + (r.output_tokens || 0);
    map.set(r.day, cur);
  }
  const data = Array.from(map.values()).sort((a, b) =>
    String(a.day).localeCompare(String(b.day)),
  );
  return { data, models: Array.from(models) };
}

export default function TrendsPage() {
  const daily = getDailyCosts(30);
  const { data, models } = shapeDailyTokens(daily);
  const heatmap = getHourlyHeatmap(60);
  const topTools = getTopTools(15, Date.now() - 30 * 86_400_000);
  const topAgents = getTopAgents(12);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Trends</h1>
        <p className="text-sm text-subtle mt-1">過去30日の傾向</p>
      </header>

      <section className="card p-5">
        <h2 className="text-sm font-semibold mb-4">Daily Tokens by Model (30d)</h2>
        {data.length === 0 ? (
          <p className="text-sm text-subtle">データなし</p>
        ) : (
          <DailyStackedArea data={data} keys={models} />
        )}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Tool Usage (30d)</h2>
          {topTools.length === 0 ? (
            <p className="text-sm text-subtle">データなし</p>
          ) : (
            <SimpleBar
              data={topTools.map((t) => ({ name: t.tool, count: t.cnt }))}
              dataKey="count"
              nameKey="name"
            />
          )}
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Sub-Agent Calls</h2>
          {topAgents.length === 0 ? (
            <p className="text-sm text-subtle">サブエージェント呼び出し記録なし</p>
          ) : (
            <SimpleBar
              data={topAgents.map((a) => ({ name: a.agent_type, count: a.cnt }))}
              dataKey="count"
              nameKey="name"
            />
          )}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold mb-4">Activity Heatmap (60d, by hour × day-of-week)</h2>
        <Heatmap data={heatmap} />
        <p className="text-[11px] text-subtle mt-3">
          ツール呼び出し数を曜日 × 時刻で可視化。色が濃いほど活動が多い時間帯。
        </p>
      </section>
    </div>
  );
}
