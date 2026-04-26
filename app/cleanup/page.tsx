import Link from "next/link";
import { getInventoryUsage, getArchives } from "@/lib/db/queries";
import type { UsageFilter, UsageSort } from "@/lib/db/queries";
import { CleanupTable, ArchiveList } from "@/components/cleanup-table";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "skill", label: "Skills" },
  { key: "agent", label: "Agents" },
  { key: "command", label: "Commands" },
  { key: "archive", label: "Archive" },
] as const;

const FILTERS: { key: UsageFilter; label: string }[] = [
  { key: "all", label: "すべて" },
  { key: "never", label: "未使用" },
  { key: "30d", label: ">30日未使用" },
  { key: "90d", label: ">90日未使用" },
];

const SORTS: { key: UsageSort; label: string }[] = [
  { key: "least_used", label: "使用回数 少→多" },
  { key: "oldest_used", label: "最終使用 古→新" },
  { key: "name", label: "名前順" },
  { key: "most_used", label: "使用回数 多→少" },
];

type Search = { tab?: string; filter?: UsageFilter; sort?: UsageSort };

export default async function CleanupPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;
  const tab = (sp.tab ?? "skill") as "skill" | "agent" | "command" | "archive";
  const filter = (sp.filter ?? "never") as UsageFilter;
  const sort = (sp.sort ?? "least_used") as UsageSort;

  let rows: ReturnType<typeof getInventoryUsage> = [];
  let archives: ReturnType<typeof getArchives> = [];
  if (tab === "archive") {
    archives = getArchives();
  } else {
    rows = getInventoryUsage(tab, { filter, sort });
  }

  const buildHref = (next: Partial<Search>) => {
    const p = new URLSearchParams();
    p.set("tab", next.tab ?? tab);
    if (tab !== "archive") {
      p.set("filter", next.filter ?? filter);
      p.set("sort", next.sort ?? sort);
    }
    return `/cleanup?${p.toString()}`;
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Cleanup</h1>
        <p className="text-sm text-subtle mt-1">
          使用頻度の低いスキル/エージェント/コマンドを発見してアーカイブできます。
          アーカイブは{" "}
          <span className="font-mono text-[11px]">~/.claude/.skillmaster-archive/</span>{" "}
          に移動 (Restore 可能)。
        </p>
      </header>

      <div className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={buildHref({ tab: t.key })}
            className={`px-4 py-2 text-sm border-b-2 -mb-px ${
              tab === t.key
                ? "border-accent text-text"
                : "border-transparent text-subtle hover:text-text"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "archive" ? (
        <ArchiveList rows={archives} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-subtle">フィルタ:</span>
            <div className="flex gap-1">
              {FILTERS.map((f) => (
                <Link
                  key={f.key}
                  href={buildHref({ filter: f.key })}
                  className={`px-3 py-1 rounded-full border ${
                    filter === f.key
                      ? "bg-accent/20 border-accent/40 text-accent"
                      : "border-border text-subtle hover:text-text"
                  }`}
                >
                  {f.label}
                </Link>
              ))}
            </div>
            <span className="text-subtle ml-3">並び:</span>
            <div className="flex gap-1">
              {SORTS.map((s) => (
                <Link
                  key={s.key}
                  href={buildHref({ sort: s.key })}
                  className={`px-3 py-1 rounded-full border ${
                    sort === s.key
                      ? "bg-accent/20 border-accent/40 text-accent"
                      : "border-border text-subtle hover:text-text"
                  }`}
                >
                  {s.label}
                </Link>
              ))}
            </div>
            <span className="ml-auto text-subtle tabular-nums">{rows.length} 件</span>
          </div>

          {tab === "skill" && filter === "never" && (
            <div className="card p-3 text-xs text-amber-300/90 leading-relaxed border-amber-500/30">
              ⚠ Skill は <strong>auto-load</strong> される仕様 (クラウドが文脈に応じて自動選択) のため、
              「未使用」と判定されているものでも、`description` のトリガー条件次第で
              暗黙的に使われている可能性があります。各行の「要検証」チップを参考に、
              削除前に実際に必要かを確認してください (まずアーカイブして様子見、が安全)。
            </div>
          )}

          <CleanupTable rows={rows} />
        </>
      )}
    </div>
  );
}
