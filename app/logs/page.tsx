import Link from "next/link";
import { getLogs } from "@/lib/db/queries";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

const SOURCES = [
  { key: "", label: "All" },
  { key: "tool", label: "Tool" },
  { key: "history", label: "User Msgs" },
  { key: "cost", label: "Cost" },
] as const;

type Search = { q?: string; source?: string; days?: string };

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;
  const q = sp.q ?? "";
  const source = sp.source ?? "";
  const days = Number(sp.days ?? "7");
  const sinceMs = Date.now() - days * 86_400_000;

  const logs = getLogs({
    limit: 500,
    q: q || undefined,
    source: source || undefined,
    sinceMs,
  });

  const SRC_COLOR: Record<string, string> = {
    tool: "text-emerald-300",
    history: "text-amber-300",
    cost: "text-blue-300",
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Logs</h1>
        <p className="text-sm text-subtle mt-1">
          直近 {days}日 / 最新 500件 / {logs.length} 件表示
        </p>
      </header>

      <form className="card p-4 flex flex-wrap items-center gap-3" action="/logs">
        <input
          name="q"
          defaultValue={q}
          placeholder="検索..."
          className="bg-bg border border-border rounded-lg px-3 py-1.5 text-sm w-72 outline-none focus:border-accent"
        />
        <select
          name="source"
          defaultValue={source}
          className="bg-bg border border-border rounded-lg px-3 py-1.5 text-sm outline-none"
        >
          {SOURCES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          name="days"
          defaultValue={String(days)}
          className="bg-bg border border-border rounded-lg px-3 py-1.5 text-sm outline-none"
        >
          {[1, 3, 7, 14, 30, 90, 365].map((d) => (
            <option key={d} value={d}>
              {d}日
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="px-4 py-1.5 text-sm bg-accent/20 text-accent border border-accent/40 rounded-lg hover:bg-accent/30"
        >
          Apply
        </button>
        {(q || source) && (
          <Link href="/logs" className="text-xs text-subtle hover:text-text">
            Clear
          </Link>
        )}
      </form>

      <div className="card overflow-hidden">
        <ul className="divide-y divide-border">
          {logs.length === 0 ? (
            <li className="px-5 py-8 text-sm text-subtle text-center">該当ログなし</li>
          ) : (
            logs.map((l, i) => (
              <li key={i} className="px-4 py-2 flex items-start gap-3 text-xs hover:bg-muted/30">
                <div className="font-mono text-subtle tabular-nums w-32 shrink-0">
                  {fmt.ts(l.timestamp)}
                </div>
                <div className={`font-mono w-16 shrink-0 ${SRC_COLOR[l.source] ?? "text-subtle"}`}>
                  {l.source}
                </div>
                {l.meta && (
                  <div className="text-subtle font-mono w-32 shrink-0 truncate">{l.meta}</div>
                )}
                <div className="font-mono break-all min-w-0 flex-1">{l.text}</div>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
