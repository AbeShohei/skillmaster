import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, getSession, getSessionEvents } from "@/lib/db/queries";
import { fmt } from "@/lib/format";

export const dynamic = "force-dynamic";

const TYPE_COLOR: Record<string, string> = {
  user: "text-emerald-300",
  assistant: "text-blue-300",
  attachment: "text-amber-300",
  system: "text-purple-300",
};

export default async function SessionPage({
  params,
}: {
  params: Promise<{ id: string; sid: string }>;
}) {
  const { id: rawId, sid } = await params;
  const id = decodeURIComponent(rawId);
  const project = getProject(id);
  const session = getSession(sid);
  if (!session) notFound();
  const events = getSessionEvents(sid, 1000);

  return (
    <div className="space-y-5">
      <div className="text-xs text-subtle">
        <Link href="/projects" className="hover:text-text">
          Projects
        </Link>
        {" / "}
        <Link href={`/projects/${encodeURIComponent(id)}`} className="hover:text-text">
          {project?.name ?? id}
        </Link>
      </div>

      <header className="card p-5">
        <div className="text-xs uppercase tracking-wide text-subtle">Session</div>
        <h1 className="text-base font-mono mt-1 break-all">{session.id}</h1>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-xs">
          <Field label="Started" value={fmt.ts(session.started_at)} />
          <Field label="Ended" value={fmt.ts(session.ended_at)} />
          <Field label="Messages" value={fmt.num(session.message_count)} />
          <Field
            label="Cost"
            value={`${fmt.usd(session.estimated_cost_usd)} (${fmt.num(
              (session.total_input_tokens || 0) + (session.total_output_tokens || 0),
            )} tok)`}
          />
        </div>
      </header>

      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold">Timeline</h2>
          <span className="text-xs text-subtle">
            {events.length} events {events.length === 1000 ? "(showing first 1000)" : ""}
          </span>
        </div>
        <ul className="divide-y divide-border">
          {events.map((e) => {
            const color = TYPE_COLOR[e.type] ?? "text-subtle";
            return (
              <li key={e.id} className="px-5 py-3 hover:bg-muted/30">
                <div className="flex items-start gap-3">
                  <div className="text-[10px] font-mono text-subtle w-32 shrink-0 pt-0.5 tabular-nums">
                    {fmt.ts(e.timestamp)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[11px] font-mono font-medium ${color}`}>{e.type}</span>
                      {e.tool_name && (
                        <span className="chip">tool: {e.tool_name}</span>
                      )}
                      {e.agent_type && (
                        <span className="chip">agent: {e.agent_type}</span>
                      )}
                      {e.is_sidechain ? <span className="chip">sidechain</span> : null}
                    </div>
                    {e.preview && (
                      <p className="text-xs text-subtle leading-relaxed whitespace-pre-wrap line-clamp-4">
                        {e.preview}
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-subtle">{label}</div>
      <div className="text-sm mt-0.5 tabular-nums">{value}</div>
    </div>
  );
}
