import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export type PlanRow = { name: string; path: string; mtime: number; body: string };
export type TodoRow = { session_id: string | null; agent_id: string | null; items_json: string; mtime: number };
export type PluginRow = { name: string; version: string | null; source: string | null; installed_at: number | null };

export function parsePlans(dir: string): PlanRow[] {
  if (!existsSync(dir)) return [];
  const out: PlanRow[] = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".md")) continue;
    const full = join(dir, f);
    try {
      const s = statSync(full);
      const body = readFileSync(full, "utf8");
      out.push({ name: f.replace(/\.md$/, ""), path: full, mtime: s.mtimeMs, body });
    } catch {
      // ignore
    }
  }
  return out;
}

export function parseTodos(dir: string): TodoRow[] {
  if (!existsSync(dir)) return [];
  const out: TodoRow[] = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".json")) continue;
    const full = join(dir, f);
    try {
      const s = statSync(full);
      const items = readFileSync(full, "utf8");
      // filename pattern: <sessionId>-agent-<agentId>.json
      const m = f.match(/^(.+?)-agent-(.+?)\.json$/);
      out.push({
        session_id: m?.[1] ?? null,
        agent_id: m?.[2] ?? null,
        items_json: items,
        mtime: s.mtimeMs,
      });
    } catch {
      // ignore
    }
  }
  return out;
}

export function parsePlugins(installedJsonPath: string): PluginRow[] {
  if (!existsSync(installedJsonPath)) return [];
  try {
    const j = JSON.parse(readFileSync(installedJsonPath, "utf8")) as Record<string, unknown>;
    const plugins = j.plugins as Record<string, unknown[]> | undefined;
    if (!plugins) return [];
    const out: PluginRow[] = [];
    for (const [name, instances] of Object.entries(plugins)) {
      if (!Array.isArray(instances) || instances.length === 0) continue;
      const inst = instances[0] as Record<string, unknown>;
      const installedAt =
        typeof inst.installedAt === "string" ? Date.parse(inst.installedAt) : null;
      out.push({
        name,
        version: typeof inst.version === "string" ? inst.version : null,
        source: typeof inst.scope === "string" ? inst.scope : null,
        installed_at: Number.isFinite(installedAt) ? (installedAt as number) : null,
      });
    }
    return out;
  } catch {
    return [];
  }
}
