import { readdirSync, statSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import type Database from "better-sqlite3";
import { PATHS } from "../claude-paths";
import { parseSkills, parseAgents, parseCommands } from "../parsers/inventory";
import { parseCostJsonl } from "../parsers/cost";
import { parseCostTrackerLog } from "../parsers/cost-tracker-log";
import { parseHistoryJsonl, extractSlashName } from "../parsers/history";
import { parseHomunculus, discoverProjectDirs } from "../parsers/projects-meta";
import { parseSessionJsonl, extractInvocationsFromEvent } from "../parsers/session-jsonl";
import { parsePlans, parseTodos, parsePlugins } from "../parsers/extras";

type Counts = {
  skills: number;
  agents: number;
  commands: number;
  projects: number;
  sessions: number;
  events: number;
  cost_records: number;
  tool_invocations: number;
  user_messages: number;
  plans: number;
  todos: number;
  plugins: number;
  invocations: number;
};

type InvocationInsert = {
  type: string;
  name: string;
  session_id: string | null;
  project_id: string | null;
  timestamp: number;
  source: string;
};

function getOffset(db: Database.Database, key: string): number {
  const row = db.prepare("SELECT byte_offset FROM ingest_state WHERE source_key = ?").get(key) as
    | { byte_offset: number }
    | undefined;
  return row?.byte_offset ?? 0;
}

function setOffset(db: Database.Database, key: string, byteOffset: number, mtime: number): void {
  db.prepare(
    `INSERT INTO ingest_state (source_key, byte_offset, last_mtime, last_indexed_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(source_key) DO UPDATE SET byte_offset=excluded.byte_offset,
       last_mtime=excluded.last_mtime, last_indexed_at=excluded.last_indexed_at`,
  ).run(key, byteOffset, mtime, Date.now());
}

function indexInventory(db: Database.Database, counts: Counts): void {
  const stmt = db.prepare(
    `INSERT INTO inventory_items (type, name, description, origin, model, tools_json, raw_md, source_path, mtime)
     VALUES (@type, @name, @description, @origin, @model, @tools_json, @raw_md, @source_path, @mtime)
     ON CONFLICT(type, name) DO UPDATE SET
       description=excluded.description, origin=excluded.origin, model=excluded.model,
       tools_json=excluded.tools_json, raw_md=excluded.raw_md,
       source_path=excluded.source_path, mtime=excluded.mtime`,
  );
  const tx = db.transaction((rows: Iterable<ReturnType<typeof stmt.run> extends infer _ ? Parameters<typeof stmt.run>[0] : never>) => {
    for (const r of rows as Iterable<Record<string, unknown>>) {
      stmt.run(r);
    }
  });
  const skills = Array.from(parseSkills(PATHS.skills));
  const agents = Array.from(parseAgents(PATHS.agents));
  const commands = Array.from(parseCommands(PATHS.commands));
  tx(skills);
  tx(agents);
  tx(commands);
  counts.skills = skills.length;
  counts.agents = agents.length;
  counts.commands = commands.length;
}

function indexProjects(db: Database.Database, counts: Counts): void {
  const stmt = db.prepare(
    `INSERT INTO projects (id, name, root, remote, created_at, last_seen, encoded_cwd)
     VALUES (@id, @name, @root, @remote, @created_at, @last_seen, @encoded_cwd)
     ON CONFLICT(id) DO UPDATE SET
       name=excluded.name, root=excluded.root, remote=excluded.remote,
       created_at=COALESCE(excluded.created_at, projects.created_at),
       last_seen=COALESCE(excluded.last_seen, projects.last_seen),
       encoded_cwd=COALESCE(excluded.encoded_cwd, projects.encoded_cwd)`,
  );
  const tx = db.transaction((rows: Record<string, unknown>[]) => {
    for (const r of rows) stmt.run(r);
  });
  const homunculus = parseHomunculus(PATHS.homunculusProjects);
  tx(homunculus as unknown as Record<string, unknown>[]);

  // From discovered project dirs (encoded cwd)
  const dirs = discoverProjectDirs(PATHS.projects);
  const upsertDir = db.prepare(
    `INSERT INTO projects (id, name, root, remote, created_at, last_seen, encoded_cwd)
     VALUES (@id, @name, @root, NULL, NULL, @last_seen, @encoded_cwd)
     ON CONFLICT(id) DO UPDATE SET
       last_seen=MAX(COALESCE(excluded.last_seen, 0), COALESCE(projects.last_seen, 0)),
       encoded_cwd=COALESCE(projects.encoded_cwd, excluded.encoded_cwd)`,
  );
  const txDir = db.transaction((items: { encodedCwd: string; root: string; lastSeen: number }[]) => {
    for (const d of items) {
      upsertDir.run({
        id: d.encodedCwd,
        name: basename(d.root) || d.encodedCwd,
        root: d.root,
        last_seen: d.lastSeen,
        encoded_cwd: d.encodedCwd,
      });
    }
  });
  txDir(dirs);
  counts.projects = db.prepare("SELECT COUNT(*) as c FROM projects").get() as unknown as number;
  const c = db.prepare("SELECT COUNT(*) as c FROM projects").get() as { c: number };
  counts.projects = c.c;
}

async function indexSessions(db: Database.Database, counts: Counts): Promise<void> {
  if (!existsSync(PATHS.projects)) return;
  const upsertSession = db.prepare(
    `INSERT INTO sessions (id, project_id, started_at, ended_at, cwd, message_count)
     VALUES (@id, @project_id, @started_at, @ended_at, @cwd, @message_count)
     ON CONFLICT(id) DO UPDATE SET
       started_at=MIN(COALESCE(excluded.started_at, sessions.started_at), COALESCE(sessions.started_at, excluded.started_at)),
       ended_at=MAX(COALESCE(excluded.ended_at, 0), COALESCE(sessions.ended_at, 0)),
       message_count=excluded.message_count`,
  );
  const insertEvent = db.prepare(
    `INSERT OR IGNORE INTO session_events
     (session_id, parent_uuid, uuid, type, is_sidechain, agent_id, agent_type, tool_name, preview, raw_json, timestamp)
     VALUES (@session_id, @parent_uuid, @uuid, @type, @is_sidechain, @agent_id, @agent_type, @tool_name, @preview, @raw_json, @timestamp)`,
  );
  const insertInvocation = db.prepare(
    `INSERT INTO invocations (type, name, session_id, project_id, timestamp, source)
     VALUES (@type, @name, @session_id, @project_id, @timestamp, @source)`,
  );
  const insertInvocationsTx = db.transaction((rows: InvocationInsert[]) => {
    for (const r of rows) insertInvocation.run(r);
  });

  const collectInvocationsFromEvent = (
    rawJson: string,
    sessionId: string,
    projectId: string,
    timestamp: number,
  ): InvocationInsert[] => {
    try {
      const j = JSON.parse(rawJson) as Record<string, unknown>;
      return extractInvocationsFromEvent(j).map((c) => ({
        type: c.type,
        name: c.name,
        session_id: sessionId,
        project_id: projectId,
        timestamp,
        source: "tool_use",
      }));
    } catch {
      return [];
    }
  };

  for (const projectDir of readdirSync(PATHS.projects)) {
    const projectPath = join(PATHS.projects, projectDir);
    let s: ReturnType<typeof statSync>;
    try {
      s = statSync(projectPath);
    } catch {
      continue;
    }
    if (!s.isDirectory()) continue;
    for (const f of readdirSync(projectPath)) {
      if (!f.endsWith(".jsonl")) continue;
      const sessionFile = join(projectPath, f);
      const sessionId = basename(f, ".jsonl");
      let fst: ReturnType<typeof statSync>;
      try {
        fst = statSync(sessionFile);
      } catch {
        continue;
      }
      const sourceKey = `session:${projectDir}/${f}`;
      const startByte = getOffset(db, sourceKey);
      let firstTs: number | null = null;
      let lastTs: number | null = null;
      let nMsg = 0;
      const tx = db.transaction((rows: Record<string, unknown>[]) => {
        for (const r of rows) insertEvent.run(r);
      });

      if (startByte < fst.size) {
        let nextByte = startByte;
        const batch: Record<string, unknown>[] = [];
        const invoBatch: InvocationInsert[] = [];
        for await (const { row, nextByte: nb } of parseSessionJsonl(sessionFile, startByte)) {
          batch.push(row as unknown as Record<string, unknown>);
          if (row.tool_name === "Skill" || row.tool_name === "Agent") {
            invoBatch.push(
              ...collectInvocationsFromEvent(row.raw_json, sessionId, projectDir, row.timestamp),
            );
          }
          nextByte = nb;
          nMsg++;
          if (firstTs === null || row.timestamp < firstTs) firstTs = row.timestamp;
          if (lastTs === null || row.timestamp > lastTs) lastTs = row.timestamp;
          if (batch.length >= 500) {
            tx(batch);
            counts.events += batch.length;
            batch.length = 0;
          }
          if (invoBatch.length >= 500) {
            insertInvocationsTx(invoBatch);
            counts.invocations += invoBatch.length;
            invoBatch.length = 0;
          }
        }
        if (batch.length) {
          tx(batch);
          counts.events += batch.length;
        }
        if (invoBatch.length) {
          insertInvocationsTx(invoBatch);
          counts.invocations += invoBatch.length;
        }
        upsertSession.run({
          id: sessionId,
          project_id: projectDir,
          started_at: firstTs,
          ended_at: lastTs,
          cwd: null,
          message_count: nMsg,
        });
        counts.sessions++;
        setOffset(db, sourceKey, nextByte, fst.mtimeMs);
      }

      // Subagent JSONLs: <projectDir>/<sessionId>/subagents/agent-*.jsonl
      const subagentDir = join(projectPath, sessionId, "subagents");
      if (existsSync(subagentDir)) {
        for (const subf of readdirSync(subagentDir)) {
          if (!subf.endsWith(".jsonl")) continue;
          const subFile = join(subagentDir, subf);
          let sst: ReturnType<typeof statSync>;
          try {
            sst = statSync(subFile);
          } catch {
            continue;
          }
          const subKey = `subagent:${projectDir}/${sessionId}/${subf}`;
          const subStart = getOffset(db, subKey);
          if (subStart >= sst.size) continue;
          // Derive agent id from filename, and look up type from sibling .meta.json
          const fileAgentId = subf.replace(/^agent-/, "").replace(/\.jsonl$/, "");
          const metaPath = join(subagentDir, `agent-${fileAgentId}.meta.json`);
          let fileAgentType: string | null = null;
          if (existsSync(metaPath)) {
            try {
              const meta = JSON.parse(
                require("node:fs").readFileSync(metaPath, "utf8"),
              ) as Record<string, unknown>;
              if (typeof meta.agentType === "string") fileAgentType = meta.agentType;
            } catch {
              // ignore
            }
          }
          let subNext = subStart;
          const sBatch: Record<string, unknown>[] = [];
          const sInvoBatch: InvocationInsert[] = [];
          let firstSubTs: number | null = null;
          for await (const { row, nextByte: nb } of parseSessionJsonl(subFile, subStart)) {
            const r = row as {
              session_id: string;
              agent_id: string | null;
              agent_type: string | null;
              is_sidechain: number;
              tool_name: string | null;
              raw_json: string;
              timestamp: number;
            };
            r.session_id = sessionId;
            if (!r.agent_id) r.agent_id = fileAgentId;
            if (!r.agent_type) r.agent_type = fileAgentType;
            r.is_sidechain = 1;
            if (firstSubTs === null) firstSubTs = r.timestamp;
            sBatch.push(row as unknown as Record<string, unknown>);
            if (r.tool_name === "Skill" || r.tool_name === "Agent") {
              sInvoBatch.push(
                ...collectInvocationsFromEvent(r.raw_json, sessionId, projectDir, r.timestamp),
              );
            }
            subNext = nb;
            if (sBatch.length >= 500) {
              tx(sBatch);
              counts.events += sBatch.length;
              sBatch.length = 0;
            }
            if (sInvoBatch.length >= 500) {
              insertInvocationsTx(sInvoBatch);
              counts.invocations += sInvoBatch.length;
              sInvoBatch.length = 0;
            }
          }
          if (sBatch.length) {
            tx(sBatch);
            counts.events += sBatch.length;
          }
          if (sInvoBatch.length) {
            insertInvocationsTx(sInvoBatch);
            counts.invocations += sInvoBatch.length;
          }
          // One invocation per subagent file (the agent execution itself)
          if (fileAgentType && firstSubTs !== null && subStart === 0) {
            insertInvocation.run({
              type: "agent",
              name: fileAgentType,
              session_id: sessionId,
              project_id: projectDir,
              timestamp: firstSubTs,
              source: "subagent",
            });
            counts.invocations++;
          }
          setOffset(db, subKey, subNext, sst.mtimeMs);
        }
      }
    }
  }
}

async function indexCosts(db: Database.Database, counts: Counts): Promise<void> {
  const path = PATHS.metricsCosts;
  if (!existsSync(path)) return;
  const st = statSync(path);
  const sourceKey = "metrics/costs.jsonl";
  const startByte = getOffset(db, sourceKey);
  if (startByte >= st.size) return;
  const stmt = db.prepare(
    `INSERT INTO cost_records (timestamp, session_id, model, input_tokens, output_tokens, estimated_cost_usd)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  let nextByte = startByte;
  const batch: { row: { timestamp: number; session_id: string | null; model: string; input_tokens: number | null; output_tokens: number | null; estimated_cost_usd: number | null }; nextByte: number }[] = [];
  const flush = () => {
    const tx = db.transaction((rows: typeof batch) => {
      for (const { row } of rows) {
        stmt.run(row.timestamp, row.session_id, row.model, row.input_tokens, row.output_tokens, row.estimated_cost_usd);
      }
    });
    if (batch.length) tx(batch);
    counts.cost_records += batch.length;
    batch.length = 0;
  };
  for await (const item of parseCostJsonl(path, startByte)) {
    batch.push(item);
    nextByte = item.nextByte;
    if (batch.length >= 500) flush();
  }
  flush();
  setOffset(db, sourceKey, nextByte, st.mtimeMs);
}

async function indexCostTrackerLog(db: Database.Database, counts: Counts): Promise<void> {
  const path = PATHS.costTrackerLog;
  if (!existsSync(path)) return;
  const st = statSync(path);
  const sourceKey = "cost-tracker.log";
  const startByte = getOffset(db, sourceKey);
  if (startByte >= st.size) return;
  const stmt = db.prepare("INSERT INTO tool_invocations (timestamp, tool, command) VALUES (?, ?, ?)");
  let nextByte = startByte;
  const batch: { timestamp: number; tool: string; command: string | null }[] = [];
  const flush = () => {
    const tx = db.transaction((rows: typeof batch) => {
      for (const r of rows) stmt.run(r.timestamp, r.tool, r.command);
    });
    if (batch.length) tx(batch);
    counts.tool_invocations += batch.length;
    batch.length = 0;
  };
  for await (const { row, nextByte: nb } of parseCostTrackerLog(path, startByte)) {
    batch.push(row);
    nextByte = nb;
    if (batch.length >= 1000) flush();
  }
  flush();
  setOffset(db, sourceKey, nextByte, st.mtimeMs);
}

async function indexHistory(db: Database.Database, counts: Counts): Promise<void> {
  const path = PATHS.historyJsonl;
  if (!existsSync(path)) return;
  const st = statSync(path);
  const sourceKey = "history.jsonl";
  const startByte = getOffset(db, sourceKey);
  if (startByte >= st.size) return;
  const stmt = db.prepare(
    "INSERT INTO user_messages (timestamp, session_id, project, display) VALUES (?, ?, ?, ?)",
  );
  const insertInvocation = db.prepare(
    `INSERT INTO invocations (type, name, session_id, project_id, timestamp, source)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  let nextByte = startByte;
  const batch: { timestamp: number; session_id: string | null; project: string | null; display: string }[] = [];
  const slashBatch: InvocationInsert[] = [];
  const flushMsgs = () => {
    const tx = db.transaction((rows: typeof batch) => {
      for (const r of rows) stmt.run(r.timestamp, r.session_id, r.project, r.display);
    });
    if (batch.length) tx(batch);
    counts.user_messages += batch.length;
    batch.length = 0;
  };
  const flushSlash = () => {
    const tx = db.transaction((rows: InvocationInsert[]) => {
      for (const r of rows)
        insertInvocation.run(r.type, r.name, r.session_id, r.project_id, r.timestamp, r.source);
    });
    if (slashBatch.length) tx(slashBatch);
    counts.invocations += slashBatch.length;
    slashBatch.length = 0;
  };
  for await (const { row, nextByte: nb } of parseHistoryJsonl(path, startByte)) {
    batch.push(row);
    const slashName = extractSlashName(row.display);
    if (slashName) {
      slashBatch.push({
        type: "slash",
        name: slashName,
        session_id: row.session_id,
        project_id: row.project,
        timestamp: row.timestamp,
        source: "slash",
      });
    }
    nextByte = nb;
    if (batch.length >= 1000) flushMsgs();
    if (slashBatch.length >= 500) flushSlash();
  }
  flushMsgs();
  flushSlash();
  setOffset(db, sourceKey, nextByte, st.mtimeMs);
}

function indexExtras(db: Database.Database, counts: Counts): void {
  const plans = parsePlans(PATHS.plans);
  const planStmt = db.prepare(
    `INSERT INTO plans (name, path, mtime, body) VALUES (@name, @path, @mtime, @body)
     ON CONFLICT(path) DO UPDATE SET name=excluded.name, mtime=excluded.mtime, body=excluded.body`,
  );
  db.transaction(() => {
    for (const p of plans) planStmt.run(p as unknown as Record<string, unknown>);
  })();
  counts.plans = plans.length;

  const todos = parseTodos(PATHS.todos);
  const todoStmt = db.prepare(
    `INSERT INTO todos (session_id, agent_id, items_json, mtime) VALUES (@session_id, @agent_id, @items_json, @mtime)
     ON CONFLICT(session_id, agent_id) DO UPDATE SET items_json=excluded.items_json, mtime=excluded.mtime`,
  );
  db.transaction(() => {
    for (const t of todos) todoStmt.run(t as unknown as Record<string, unknown>);
  })();
  counts.todos = todos.length;

  const plugins = parsePlugins(PATHS.pluginsInstalled);
  const pluginStmt = db.prepare(
    `INSERT INTO plugins (name, version, source, installed_at) VALUES (@name, @version, @source, @installed_at)
     ON CONFLICT(name) DO UPDATE SET version=excluded.version, source=excluded.source, installed_at=excluded.installed_at`,
  );
  db.transaction(() => {
    for (const p of plugins) pluginStmt.run(p as unknown as Record<string, unknown>);
  })();
  counts.plugins = plugins.length;
}

function rollupSessionCosts(db: Database.Database): void {
  db.exec(`
    UPDATE sessions SET
      total_input_tokens = COALESCE((SELECT SUM(input_tokens) FROM cost_records WHERE session_id = sessions.id), 0),
      total_output_tokens = COALESCE((SELECT SUM(output_tokens) FROM cost_records WHERE session_id = sessions.id), 0),
      estimated_cost_usd = COALESCE((SELECT SUM(estimated_cost_usd) FROM cost_records WHERE session_id = sessions.id), 0)
  `);
}

export async function fullScan(db: Database.Database): Promise<Counts> {
  const counts: Counts = {
    skills: 0,
    agents: 0,
    commands: 0,
    projects: 0,
    sessions: 0,
    events: 0,
    cost_records: 0,
    tool_invocations: 0,
    user_messages: 0,
    plans: 0,
    todos: 0,
    plugins: 0,
    invocations: 0,
  };
  indexInventory(db, counts);
  indexProjects(db, counts);
  await indexSessions(db, counts);
  await indexCosts(db, counts);
  await indexCostTrackerLog(db, counts);
  await indexHistory(db, counts);
  indexExtras(db, counts);
  rollupSessionCosts(db);
  return counts;
}
