import { getDb } from "./client";

export type CountSummary = {
  skills: number;
  agents: number;
  commands: number;
  projects: number;
  sessions: number;
  todayTokens: number;
  todayCostUsd: number;
  totalCostUsd: number;
};

export function getCountSummary(): CountSummary {
  const db = getDb();
  const num = (sql: string): number => {
    const r = db.prepare(sql).get() as { v: number | null } | undefined;
    return r?.v ?? 0;
  };
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  return {
    skills: num("SELECT COUNT(*) as v FROM inventory_items WHERE type='skill'"),
    agents: num("SELECT COUNT(*) as v FROM inventory_items WHERE type='agent'"),
    commands: num("SELECT COUNT(*) as v FROM inventory_items WHERE type='command'"),
    projects: num("SELECT COUNT(*) as v FROM projects"),
    sessions: num("SELECT COUNT(*) as v FROM sessions"),
    todayTokens: num(
      `SELECT COALESCE(SUM(input_tokens + output_tokens), 0) as v FROM cost_records WHERE timestamp >= ${todayMs}`,
    ),
    todayCostUsd: num(
      `SELECT COALESCE(SUM(estimated_cost_usd), 0) as v FROM cost_records WHERE timestamp >= ${todayMs}`,
    ),
    totalCostUsd: num("SELECT COALESCE(SUM(estimated_cost_usd), 0) as v FROM cost_records"),
  };
}

export function getRecentSessions(limit = 10) {
  const db = getDb();
  return db
    .prepare(
      `SELECT s.*, p.name as project_name FROM sessions s
       LEFT JOIN projects p ON p.id = s.project_id
       WHERE s.started_at IS NOT NULL
       ORDER BY s.started_at DESC LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    project_id: string | null;
    project_name: string | null;
    started_at: number | null;
    ended_at: number | null;
    message_count: number;
    estimated_cost_usd: number;
    total_input_tokens: number;
    total_output_tokens: number;
  }>;
}

export function getTopTools(limit = 10, sinceMs?: number) {
  const db = getDb();
  const since = sinceMs ?? 0;
  return db
    .prepare(
      `SELECT tool, COUNT(*) as cnt FROM tool_invocations
       WHERE timestamp >= ?
       GROUP BY tool ORDER BY cnt DESC LIMIT ?`,
    )
    .all(since, limit) as Array<{ tool: string; cnt: number }>;
}

export function getTopProjects(limit = 5) {
  const db = getDb();
  return db
    .prepare(
      `SELECT p.id, p.name, p.last_seen,
              (SELECT COUNT(*) FROM sessions s WHERE s.project_id = p.id) as session_count,
              (SELECT COALESCE(SUM(estimated_cost_usd),0) FROM sessions s WHERE s.project_id = p.id) as cost
       FROM projects p
       WHERE p.last_seen IS NOT NULL
       ORDER BY p.last_seen DESC LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    name: string;
    last_seen: number;
    session_count: number;
    cost: number;
  }>;
}

export function getInventory(type: "skill" | "agent" | "command", q?: string) {
  const db = getDb();
  if (q && q.trim()) {
    const like = `%${q}%`;
    return db
      .prepare(
        `SELECT type, name, description, origin, model, tools_json FROM inventory_items
         WHERE type = ? AND (name LIKE ? OR description LIKE ?)
         ORDER BY name`,
      )
      .all(type, like, like) as Array<InventoryListItem>;
  }
  return db
    .prepare(
      `SELECT type, name, description, origin, model, tools_json FROM inventory_items
       WHERE type = ? ORDER BY name`,
    )
    .all(type) as Array<InventoryListItem>;
}

export type InventoryListItem = {
  type: string;
  name: string;
  description: string | null;
  origin: string | null;
  model: string | null;
  tools_json: string | null;
};

export function getInventoryItem(type: string, name: string) {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM inventory_items WHERE type = ? AND name = ?`,
    )
    .get(type, name) as
    | {
        type: string;
        name: string;
        description: string | null;
        origin: string | null;
        model: string | null;
        tools_json: string | null;
        raw_md: string;
        source_path: string;
        mtime: number;
      }
    | undefined;
}

export function getProjects() {
  const db = getDb();
  return db
    .prepare(
      `SELECT p.*,
              (SELECT COUNT(*) FROM sessions s WHERE s.project_id = p.id) as session_count,
              (SELECT COALESCE(SUM(estimated_cost_usd),0) FROM sessions s WHERE s.project_id = p.id) as cost
       FROM projects p
       ORDER BY COALESCE(p.last_seen, 0) DESC`,
    )
    .all() as Array<{
    id: string;
    name: string;
    root: string;
    remote: string | null;
    last_seen: number | null;
    created_at: number | null;
    encoded_cwd: string | null;
    session_count: number;
    cost: number;
  }>;
}

export function getProject(id: string) {
  const db = getDb();
  return db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as
    | {
        id: string;
        name: string;
        root: string;
        remote: string | null;
        created_at: number | null;
        last_seen: number | null;
        encoded_cwd: string | null;
      }
    | undefined;
}

export function getProjectSessions(projectId: string) {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM sessions WHERE project_id = ?
       ORDER BY COALESCE(started_at, 0) DESC`,
    )
    .all(projectId) as Array<{
    id: string;
    started_at: number | null;
    ended_at: number | null;
    message_count: number;
    estimated_cost_usd: number;
    total_input_tokens: number;
    total_output_tokens: number;
  }>;
}

export function getSession(id: string) {
  const db = getDb();
  return db.prepare("SELECT * FROM sessions WHERE id = ?").get(id) as
    | {
        id: string;
        project_id: string | null;
        started_at: number | null;
        ended_at: number | null;
        message_count: number;
        estimated_cost_usd: number;
        total_input_tokens: number;
        total_output_tokens: number;
      }
    | undefined;
}

export function getSessionEvents(sessionId: string, limit = 500) {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, parent_uuid, uuid, type, is_sidechain, agent_id, agent_type, tool_name, preview, timestamp
       FROM session_events WHERE session_id = ?
       ORDER BY timestamp ASC LIMIT ?`,
    )
    .all(sessionId, limit) as Array<{
    id: number;
    parent_uuid: string | null;
    uuid: string;
    type: string;
    is_sidechain: number;
    agent_id: string | null;
    agent_type: string | null;
    tool_name: string | null;
    preview: string | null;
    timestamp: number;
  }>;
}

export function getDailyCosts(days = 30) {
  const db = getDb();
  const since = Date.now() - days * 86400_000;
  return db
    .prepare(
      `SELECT
         strftime('%Y-%m-%d', timestamp/1000, 'unixepoch', 'localtime') as day,
         model,
         SUM(input_tokens) as input_tokens,
         SUM(output_tokens) as output_tokens,
         SUM(estimated_cost_usd) as cost
       FROM cost_records
       WHERE timestamp >= ?
       GROUP BY day, model
       ORDER BY day ASC`,
    )
    .all(since) as Array<{
    day: string;
    model: string;
    input_tokens: number;
    output_tokens: number;
    cost: number;
  }>;
}

export function getHourlyHeatmap(days = 30) {
  const db = getDb();
  const since = Date.now() - days * 86400_000;
  return db
    .prepare(
      `SELECT
         CAST(strftime('%w', timestamp/1000, 'unixepoch', 'localtime') AS INTEGER) as dow,
         CAST(strftime('%H', timestamp/1000, 'unixepoch', 'localtime') AS INTEGER) as hour,
         COUNT(*) as cnt
       FROM tool_invocations
       WHERE timestamp >= ?
       GROUP BY dow, hour`,
    )
    .all(since) as Array<{ dow: number; hour: number; cnt: number }>;
}

export function getModelCostBreakdown() {
  const db = getDb();
  return db
    .prepare(
      `SELECT model, SUM(estimated_cost_usd) as cost,
              SUM(input_tokens) as input_tokens, SUM(output_tokens) as output_tokens
       FROM cost_records
       WHERE estimated_cost_usd > 0
       GROUP BY model ORDER BY cost DESC`,
    )
    .all() as Array<{
    model: string;
    cost: number;
    input_tokens: number;
    output_tokens: number;
  }>;
}

export function getTopSessionsByCost(limit = 20) {
  const db = getDb();
  return db
    .prepare(
      `SELECT s.id, s.project_id, p.name as project_name, s.started_at,
              s.estimated_cost_usd, s.total_input_tokens, s.total_output_tokens
       FROM sessions s
       LEFT JOIN projects p ON p.id = s.project_id
       WHERE s.estimated_cost_usd > 0
       ORDER BY s.estimated_cost_usd DESC LIMIT ?`,
    )
    .all(limit) as Array<{
    id: string;
    project_id: string | null;
    project_name: string | null;
    started_at: number | null;
    estimated_cost_usd: number;
    total_input_tokens: number;
    total_output_tokens: number;
  }>;
}

export function getTopAgents(limit = 15) {
  const db = getDb();
  return db
    .prepare(
      `SELECT agent_type, COUNT(*) as cnt FROM session_events
       WHERE agent_type IS NOT NULL
       GROUP BY agent_type ORDER BY cnt DESC LIMIT ?`,
    )
    .all(limit) as Array<{ agent_type: string; cnt: number }>;
}

export type LogRow = {
  source: "tool" | "history" | "cost";
  timestamp: number;
  text: string;
  meta: string | null;
};

export type UsageFilter = "all" | "never" | "30d" | "90d";
export type UsageSort = "least_used" | "oldest_used" | "name" | "most_used";

export type InventoryUsageRow = {
  type: string;
  name: string;
  description: string | null;
  origin: string | null;
  model: string | null;
  mtime: number;
  use_count: number;
  last_used: number | null;
  auto_load_risk: number; // 1 = skill (auto-load possible), 0 = others
};

export function getInventoryUsage(
  type: "skill" | "agent" | "command",
  opts: { filter?: UsageFilter; sort?: UsageSort } = {},
): InventoryUsageRow[] {
  const db = getDb();
  // For 'slash' invocations, also match against this inventory item's name (treat slash-typed as command/skill use)
  const sql = `
    SELECT
      i.type,
      i.name,
      i.description,
      i.origin,
      i.model,
      i.mtime,
      COALESCE((
        SELECT COUNT(*)
        FROM invocations v
        WHERE v.name = i.name AND (v.type = i.type OR v.type = 'slash')
      ), 0) AS use_count,
      (
        SELECT MAX(timestamp)
        FROM invocations v
        WHERE v.name = i.name AND (v.type = i.type OR v.type = 'slash')
      ) AS last_used,
      CASE WHEN i.type = 'skill' THEN 1 ELSE 0 END AS auto_load_risk
    FROM inventory_items i
    WHERE i.type = ?
  `;
  let rows = db.prepare(sql).all(type) as InventoryUsageRow[];

  const now = Date.now();
  switch (opts.filter) {
    case "never":
      rows = rows.filter((r) => r.use_count === 0);
      break;
    case "30d":
      rows = rows.filter((r) => !r.last_used || now - r.last_used > 30 * 86_400_000);
      break;
    case "90d":
      rows = rows.filter((r) => !r.last_used || now - r.last_used > 90 * 86_400_000);
      break;
  }

  switch (opts.sort ?? "least_used") {
    case "name":
      rows.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case "most_used":
      rows.sort((a, b) => b.use_count - a.use_count);
      break;
    case "oldest_used":
      rows.sort((a, b) => (a.last_used ?? 0) - (b.last_used ?? 0));
      break;
    case "least_used":
    default:
      rows.sort((a, b) => {
        if (a.use_count !== b.use_count) return a.use_count - b.use_count;
        return (a.last_used ?? 0) - (b.last_used ?? 0);
      });
      break;
  }
  return rows;
}

export type ArchiveRow = {
  id: number;
  type: string;
  name: string;
  archived_at: number;
  original_path: string;
  archive_path: string;
  use_count_at_archive: number | null;
  last_used_at_archive: number | null;
};

export function getArchives(): ArchiveRow[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, type, name, archived_at, original_path, archive_path,
              use_count_at_archive, last_used_at_archive
       FROM archives
       ORDER BY archived_at DESC`,
    )
    .all() as ArchiveRow[];
}

export function getLogs(opts: { limit: number; q?: string; source?: string; sinceMs?: number }) {
  const db = getDb();
  const { limit, q, source, sinceMs = 0 } = opts;
  const like = q ? `%${q}%` : null;

  const queries: string[] = [];
  const params: unknown[] = [];

  if (!source || source === "tool") {
    queries.push(
      `SELECT 'tool' as source, timestamp, COALESCE(command,'') as text, tool as meta FROM tool_invocations
       WHERE timestamp >= ? ${like ? "AND (tool LIKE ? OR command LIKE ?)" : ""}`,
    );
    params.push(sinceMs);
    if (like) {
      params.push(like, like);
    }
  }
  if (!source || source === "history") {
    queries.push(
      `SELECT 'history' as source, timestamp, display as text, project as meta FROM user_messages
       WHERE timestamp >= ? ${like ? "AND display LIKE ?" : ""}`,
    );
    params.push(sinceMs);
    if (like) params.push(like);
  }
  if (!source || source === "cost") {
    queries.push(
      `SELECT 'cost' as source, timestamp,
              COALESCE(model,'') || ' in=' || COALESCE(input_tokens,0) || ' out=' || COALESCE(output_tokens,0) as text,
              session_id as meta FROM cost_records
       WHERE timestamp >= ? ${like ? "AND (model LIKE ? OR session_id LIKE ?)" : ""}`,
    );
    params.push(sinceMs);
    if (like) params.push(like, like);
  }

  const sql = `SELECT * FROM (${queries.join(" UNION ALL ")}) ORDER BY timestamp DESC LIMIT ?`;
  params.push(limit);
  return db.prepare(sql).all(...params) as LogRow[];
}
