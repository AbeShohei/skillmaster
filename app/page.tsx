import Link from "next/link";
import {
  getCountSummary,
  getRecentSessions,
  getTopTools,
  getTopProjects,
  getTopAgents,
} from "@/lib/db/queries";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-5">
      <div className="text-[11px] uppercase tracking-wide text-subtle">{label}</div>
      <div className="text-3xl font-semibold mt-1.5 tabular-nums">{value}</div>
      {sub && <div className="text-xs text-subtle mt-1">{sub}</div>}
    </div>
  );
}

export default function OverviewPage() {
  const summary = getCountSummary();
  const recent = getRecentSessions(8);
  const last24 = Date.now() - 86_400_000;
  const topTools = getTopTools(8, last24);
  const topProjects = getTopProjects(6);
  const topAgents = getTopAgents(8);

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-subtle mt-1">
          ~/.claude を索引化して可視化。ファイル監視で自動更新します。
        </p>
      </header>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Skills" value={fmt.num(summary.skills)} />
        <Stat label="Agents" value={fmt.num(summary.agents)} />
        <Stat label="Commands" value={fmt.num(summary.commands)} />
        <Stat label="Projects" value={fmt.num(summary.projects)} />
        <Stat label="Sessions" value={fmt.num(summary.sessions)} />
        <Stat
          label="Today's Tokens"
          value={fmt.num(summary.todayTokens)}
          sub={`${fmt.usd(summary.todayCostUsd)} (推定)`}
        />
        <Stat label="Total Cost" value={fmt.usd(summary.totalCostUsd)} sub="記録全期間" />
        <Stat
          label="Storage"
          value={`${Math.round((summary.skills + summary.agents + summary.commands) / 10) * 10}+`}
          sub="installed items"
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Recent Sessions</h2>
            <Link href="/projects" className="text-xs text-subtle hover:text-text">
              All projects →
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="text-sm text-subtle">セッションが見つかりません。</p>
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((s) => (
                <li key={s.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm truncate">
                      <Link
                        href={`/projects/${encodeURIComponent(s.project_id ?? "_")}/sessions/${s.id}`}
                        className="hover:underline"
                      >
                        {s.project_name ?? s.project_id ?? "(unknown)"}
                      </Link>
                    </div>
                    <div className="text-[11px] text-subtle font-mono truncate">{s.id}</div>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-subtle shrink-0">
                    <span className="tabular-nums">{fmt.num(s.message_count)} msgs</span>
                    <span className="tabular-nums">{fmt.usd(s.estimated_cost_usd)}</span>
                    <span className="w-20 text-right">{fmt.rel(s.started_at)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Top Tools (24h)</h2>
          {topTools.length === 0 ? (
            <p className="text-sm text-subtle">直近24時間に記録なし。</p>
          ) : (
            <ul className="space-y-2">
              {topTools.map((t) => {
                const max = topTools[0].cnt;
                const pct = (t.cnt / max) * 100;
                return (
                  <li key={t.tool}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono">{t.tool}</span>
                      <span className="text-subtle tabular-nums">{fmt.num(t.cnt)}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Most Recent Projects</h2>
          {topProjects.length === 0 ? (
            <p className="text-sm text-subtle">プロジェクトが見つかりません。</p>
          ) : (
            <ul className="divide-y divide-border">
              {topProjects.map((p) => (
                <li key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/projects/${encodeURIComponent(p.id)}`}
                      className="text-sm hover:underline truncate block"
                    >
                      {p.name}
                    </Link>
                    <div className="text-[11px] text-subtle">
                      {fmt.num(p.session_count)} sessions
                    </div>
                  </div>
                  <div className="text-xs text-subtle text-right shrink-0">
                    <div>{fmt.rel(p.last_seen)}</div>
                    <div className="tabular-nums">{fmt.usd(p.cost)}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-4">Top Sub-Agents (all time)</h2>
          {topAgents.length === 0 ? (
            <p className="text-sm text-subtle">サブエージェント呼び出しが記録されていません。</p>
          ) : (
            <ul className="space-y-2">
              {topAgents.map((a) => {
                const max = topAgents[0].cnt;
                const pct = (a.cnt / max) * 100;
                return (
                  <li key={a.agent_type}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono truncate">{a.agent_type}</span>
                      <span className="text-subtle tabular-nums">{fmt.num(a.cnt)}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
