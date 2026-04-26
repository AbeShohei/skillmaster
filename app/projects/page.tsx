import Link from "next/link";
import { getProjects } from "@/lib/db/queries";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function ProjectsPage() {
  const projects = getProjects();
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
        <p className="text-sm text-subtle mt-1">{projects.length} projects</p>
      </header>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase tracking-wide text-subtle">
            <tr className="border-b border-border">
              <th className="text-left px-4 py-3 font-medium">Project</th>
              <th className="text-left px-4 py-3 font-medium">Root</th>
              <th className="text-right px-4 py-3 font-medium">Sessions</th>
              <th className="text-right px-4 py-3 font-medium">Cost</th>
              <th className="text-right px-4 py-3 font-medium">Last Seen</th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="px-4 py-2.5">
                  <Link
                    href={`/projects/${encodeURIComponent(p.id)}`}
                    className="hover:underline font-medium"
                  >
                    {p.name}
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-xs font-mono text-subtle truncate max-w-[28rem]">
                  {p.root}
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{fmt.num(p.session_count)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{fmt.usd(p.cost)}</td>
                <td className="px-4 py-2.5 text-right text-xs text-subtle">{fmt.rel(p.last_seen)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
