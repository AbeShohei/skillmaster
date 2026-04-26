import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export type ProjectRow = {
  id: string;
  name: string;
  root: string;
  remote: string | null;
  created_at: number | null;
  last_seen: number | null;
  encoded_cwd: string | null;
};

const tsToMs = (v: unknown): number | null => {
  if (typeof v === "string") {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  if (typeof v === "number") return v;
  return null;
};

export function parseHomunculus(path: string): ProjectRow[] {
  if (!existsSync(path)) return [];
  try {
    const j = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    const out: ProjectRow[] = [];
    for (const [id, v] of Object.entries(j)) {
      if (!v || typeof v !== "object") continue;
      const o = v as Record<string, unknown>;
      out.push({
        id,
        name: typeof o.name === "string" ? o.name : id,
        root: typeof o.root === "string" ? o.root : "",
        remote: typeof o.remote === "string" && o.remote ? o.remote : null,
        created_at: tsToMs(o.created_at),
        last_seen: tsToMs(o.last_seen),
        encoded_cwd: null,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export function discoverProjectDirs(projectsRoot: string): { encodedCwd: string; root: string; lastSeen: number }[] {
  if (!existsSync(projectsRoot)) return [];
  const out: { encodedCwd: string; root: string; lastSeen: number }[] = [];
  for (const dir of readdirSync(projectsRoot)) {
    const full = join(projectsRoot, dir);
    let s: ReturnType<typeof statSync>;
    try {
      s = statSync(full);
    } catch {
      continue;
    }
    if (!s.isDirectory()) continue;
    const decoded = "/" + dir.replace(/^-/, "").replace(/-/g, "/");
    out.push({ encodedCwd: dir, root: decoded, lastSeen: s.mtimeMs });
  }
  return out;
}
