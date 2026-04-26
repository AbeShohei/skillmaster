import Link from "next/link";
import { getModelCostBreakdown, getTopSessionsByCost, getCountSummary } from "@/lib/db/queries";
import { ModelPie } from "@/components/charts";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function CostsPage() {
  const summary = getCountSummary();
  const byModel = getModelCostBreakdown();
  const topSessions = getTopSessionsByCost(20);

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Costs</h1>
          <p className="text-sm text-subtle mt-1">推定コストとトークン消費</p>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase tracking-wide text-subtle">Total estimated</div>
          <div className="text-2xl font-semibold tabular-nums mt-0.5">
            {fmt.usd(summary.totalCostUsd)}
          </div>
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Cost by Model</h2>
          {byModel.length === 0 ? (
            <p className="text-sm text-subtle">課金記録なし</p>
          ) : (
            <ModelPie data={byModel.map((m) => ({ model: m.model, cost: m.cost }))} />
          )}
        </div>
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Model Detail</h2>
          {byModel.length === 0 ? (
            <p className="text-sm text-subtle">データなし</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-subtle">
                <tr>
                  <th className="text-left py-2 font-medium">Model</th>
                  <th className="text-right py-2 font-medium">Input</th>
                  <th className="text-right py-2 font-medium">Output</th>
                  <th className="text-right py-2 font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {byModel.map((m) => (
                  <tr key={m.model} className="border-t border-border">
                    <td className="py-2 font-mono text-xs">{m.model}</td>
                    <td className="py-2 text-right tabular-nums text-xs">{fmt.num(m.input_tokens)}</td>
                    <td className="py-2 text-right tabular-nums text-xs">{fmt.num(m.output_tokens)}</td>
                    <td className="py-2 text-right tabular-nums">{fmt.usd(m.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h2 className="text-sm font-semibold">Top Sessions by Cost</h2>
        </div>
        {topSessions.length === 0 ? (
          <p className="px-5 py-6 text-sm text-subtle">課金されたセッションなし</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-subtle">
              <tr className="border-b border-border">
                <th className="text-left px-4 py-2.5 font-medium">Project</th>
                <th className="text-left px-4 py-2.5 font-medium">Session</th>
                <th className="text-right px-4 py-2.5 font-medium">Tokens</th>
                <th className="text-right px-4 py-2.5 font-medium">Cost</th>
                <th className="text-right px-4 py-2.5 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {topSessions.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-2.5">{s.project_name ?? s.project_id ?? "—"}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">
                    <Link
                      href={`/projects/${encodeURIComponent(s.project_id ?? "_")}/sessions/${s.id}`}
                      className="hover:underline"
                    >
                      {s.id.slice(0, 8)}…
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-xs">
                    {fmt.num((s.total_input_tokens || 0) + (s.total_output_tokens || 0))}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt.usd(s.estimated_cost_usd)}</td>
                  <td className="px-4 py-2.5 text-right text-xs text-subtle">{fmt.rel(s.started_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
