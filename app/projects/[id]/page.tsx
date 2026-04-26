import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, getProjectSessions } from "@/lib/db/queries";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  const id = decodeURIComponent(rawId);
  const project = getProject(id);
  if (!project) notFound();
  const sessions = getProjectSessions(id);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/projects" className="text-xs text-subtle hover:text-text">
          ← Projects
        </Link>
      </div>
      <header className="card p-5">
        <h1 className="text-xl font-semibold tracking-tight">{project.name}</h1>
        <div className="text-xs font-mono text-subtle mt-1">{project.root}</div>
        {project.remote && (
          <div className="text-xs font-mono text-subtle mt-1">↗ {project.remote}</div>
        )}
        <div className="flex gap-6 mt-4 text-xs text-subtle">
          <span>created {fmt.date(project.created_at)}</span>
          <span>last seen {fmt.rel(project.last_seen)}</span>
          <span>{sessions.length} sessions</span>
        </div>
      </header>

      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-border">
          <h2 className="text-sm font-semibold">Sessions</h2>
        </div>
        {sessions.length === 0 ? (
          <p className="px-5 py-6 text-sm text-subtle">セッションが見つかりません。</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-[11px] uppercase tracking-wide text-subtle">
              <tr className="border-b border-border">
                <th className="text-left px-4 py-2.5 font-medium">Session</th>
                <th className="text-right px-4 py-2.5 font-medium">Messages</th>
                <th className="text-right px-4 py-2.5 font-medium">Tokens</th>
                <th className="text-right px-4 py-2.5 font-medium">Cost</th>
                <th className="text-right px-4 py-2.5 font-medium">Started</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/projects/${encodeURIComponent(id)}/sessions/${s.id}`}
                      className="hover:underline font-mono text-xs"
                    >
                      {s.id.slice(0, 8)}…{s.id.slice(-4)}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt.num(s.message_count)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-xs text-subtle">
                    {fmt.num((s.total_input_tokens || 0) + (s.total_output_tokens || 0))}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt.usd(s.estimated_cost_usd)}</td>
                  <td className="px-4 py-2.5 text-right text-xs text-subtle">
                    {fmt.rel(s.started_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
