import Link from "next/link";
import { notFound } from "next/navigation";
import { getInventoryItem } from "@/lib/db/queries";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function InventoryDetailPage({
  params,
}: {
  params: Promise<{ type: string; name: string }>;
}) {
  const { type, name: rawName } = await params;
  const name = decodeURIComponent(rawName);
  const item = getInventoryItem(type, name);
  if (!item) notFound();

  const tools = item.tools_json ? (JSON.parse(item.tools_json) as string[]) : null;

  return (
    <div className="space-y-5">
      <div>
        <Link href={`/inventory?type=${type}`} className="text-xs text-subtle hover:text-text">
          ← Inventory
        </Link>
      </div>
      <header className="card p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wide text-subtle">{item.type}</div>
            <h1 className="text-xl font-mono font-semibold mt-1 break-all">{item.name}</h1>
            {item.description && (
              <p className="text-sm text-subtle mt-2 leading-relaxed">{item.description}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0 justify-end">
            {item.origin && <span className="chip">origin: {item.origin}</span>}
            {item.model && <span className="chip">model: {item.model}</span>}
          </div>
        </div>
        {tools && tools.length > 0 && (
          <div className="mt-4">
            <div className="text-[11px] uppercase tracking-wide text-subtle mb-1.5">Tools</div>
            <div className="flex flex-wrap gap-1.5">
              {tools.map((t) => (
                <span key={t} className="chip">{t}</span>
              ))}
            </div>
          </div>
        )}
        <div className="mt-4 flex gap-4 text-[11px] text-subtle font-mono">
          <span>updated {fmt.rel(item.mtime)}</span>
          <span className="truncate">{item.source_path}</span>
        </div>
      </header>

      <div className="card p-5">
        <h2 className="text-sm font-semibold mb-3">Source</h2>
        <pre className="text-xs leading-relaxed whitespace-pre-wrap font-mono text-subtle overflow-x-auto">
{item.raw_md}
        </pre>
      </div>
    </div>
  );
}
