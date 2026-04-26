import Link from "next/link";
import { getInventory } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "skill", label: "Skills" },
  { key: "agent", label: "Agents" },
  { key: "command", label: "Commands" },
] as const;

type Search = { type?: string; q?: string };

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const sp = await searchParams;
  const type = ((sp.type as "skill" | "agent" | "command") ?? "skill") as
    | "skill"
    | "agent"
    | "command";
  const q = sp.q ?? "";
  const items = getInventory(type, q);

  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Inventory</h1>
          <p className="text-sm text-subtle mt-1">
            ~/.claude/{type}s/ から読み込み。{items.length} 件。
          </p>
        </div>
        <form className="flex gap-2" action="/inventory">
          <input type="hidden" name="type" value={type} />
          <input
            name="q"
            defaultValue={q}
            placeholder="検索..."
            className="bg-surface border border-border rounded-lg px-3 py-1.5 text-sm w-64 outline-none focus:border-accent"
          />
        </form>
      </header>

      <div className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/inventory?type=${t.key}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            className={`px-4 py-2 text-sm border-b-2 -mb-px ${
              type === t.key
                ? "border-accent text-text"
                : "border-transparent text-subtle hover:text-text"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-subtle py-10 text-center">該当なし</p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {items.map((item) => {
            const tools = item.tools_json
              ? (JSON.parse(item.tools_json) as string[])
              : null;
            return (
              <li key={`${item.type}:${item.name}`}>
                <Link
                  href={`/inventory/${item.type}/${encodeURIComponent(item.name)}`}
                  className="block card p-4 hover:border-accent transition-colors h-full"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-mono text-sm font-medium truncate">{item.name}</div>
                    {item.origin && <span className="chip shrink-0">{item.origin}</span>}
                  </div>
                  {item.description && (
                    <p className="text-xs text-subtle mt-2 line-clamp-3 leading-relaxed">
                      {item.description}
                    </p>
                  )}
                  {(item.model || tools) && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {item.model && <span className="chip">model: {item.model}</span>}
                      {tools && tools.length <= 4 && tools.map((t) => (
                        <span key={t} className="chip">{t}</span>
                      ))}
                      {tools && tools.length > 4 && (
                        <span className="chip">{tools.length} tools</span>
                      )}
                    </div>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
