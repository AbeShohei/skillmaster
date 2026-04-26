CREATE TABLE IF NOT EXISTS inventory_items (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  origin TEXT,
  model TEXT,
  tools_json TEXT,
  raw_md TEXT,
  source_path TEXT NOT NULL,
  mtime INTEGER NOT NULL,
  UNIQUE(type, name)
);
CREATE INDEX IF NOT EXISTS idx_inv_type ON inventory_items(type);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  root TEXT NOT NULL,
  remote TEXT,
  created_at INTEGER,
  last_seen INTEGER,
  encoded_cwd TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  started_at INTEGER,
  ended_at INTEGER,
  cwd TEXT,
  status TEXT,
  message_count INTEGER DEFAULT 0,
  total_input_tokens INTEGER DEFAULT 0,
  total_output_tokens INTEGER DEFAULT 0,
  estimated_cost_usd REAL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_sessions_project ON sessions(project_id, started_at DESC);

CREATE TABLE IF NOT EXISTS session_events (
  id INTEGER PRIMARY KEY,
  session_id TEXT NOT NULL,
  parent_uuid TEXT,
  uuid TEXT NOT NULL,
  type TEXT NOT NULL,
  is_sidechain INTEGER DEFAULT 0,
  agent_id TEXT,
  agent_type TEXT,
  tool_name TEXT,
  preview TEXT,
  raw_json TEXT,
  timestamp INTEGER NOT NULL,
  UNIQUE(session_id, uuid)
);
CREATE INDEX IF NOT EXISTS idx_se_session ON session_events(session_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_se_tool ON session_events(tool_name, timestamp);
CREATE INDEX IF NOT EXISTS idx_se_agent ON session_events(agent_type, timestamp);

CREATE TABLE IF NOT EXISTS cost_records (
  id INTEGER PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  session_id TEXT,
  model TEXT NOT NULL,
  input_tokens INTEGER,
  output_tokens INTEGER,
  estimated_cost_usd REAL
);
CREATE INDEX IF NOT EXISTS idx_cost_ts ON cost_records(timestamp);
CREATE INDEX IF NOT EXISTS idx_cost_model ON cost_records(model);
CREATE INDEX IF NOT EXISTS idx_cost_session ON cost_records(session_id);

CREATE TABLE IF NOT EXISTS tool_invocations (
  id INTEGER PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  tool TEXT NOT NULL,
  command TEXT
);
CREATE INDEX IF NOT EXISTS idx_tool_ts ON tool_invocations(timestamp);
CREATE INDEX IF NOT EXISTS idx_tool_name ON tool_invocations(tool);

CREATE TABLE IF NOT EXISTS user_messages (
  id INTEGER PRIMARY KEY,
  timestamp INTEGER NOT NULL,
  session_id TEXT,
  project TEXT,
  display TEXT
);
CREATE INDEX IF NOT EXISTS idx_um_ts ON user_messages(timestamp);
CREATE INDEX IF NOT EXISTS idx_um_project ON user_messages(project);

CREATE TABLE IF NOT EXISTS plans (
  id INTEGER PRIMARY KEY,
  name TEXT,
  path TEXT UNIQUE,
  mtime INTEGER,
  body TEXT
);

CREATE TABLE IF NOT EXISTS todos (
  id INTEGER PRIMARY KEY,
  session_id TEXT,
  agent_id TEXT,
  items_json TEXT,
  mtime INTEGER,
  UNIQUE(session_id, agent_id)
);

CREATE TABLE IF NOT EXISTS plugins (
  name TEXT PRIMARY KEY,
  version TEXT,
  source TEXT,
  installed_at INTEGER
);

CREATE TABLE IF NOT EXISTS ingest_state (
  source_key TEXT PRIMARY KEY,
  byte_offset INTEGER DEFAULT 0,
  last_mtime INTEGER,
  last_indexed_at INTEGER
);

CREATE TABLE IF NOT EXISTS invocations (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL,            -- 'skill' | 'agent' | 'command' | 'slash'
  name TEXT NOT NULL,
  session_id TEXT,
  project_id TEXT,
  timestamp INTEGER NOT NULL,
  source TEXT NOT NULL           -- 'tool_use' | 'slash'
);
CREATE INDEX IF NOT EXISTS idx_invo_type_name ON invocations(type, name);
CREATE INDEX IF NOT EXISTS idx_invo_ts ON invocations(timestamp);
CREATE INDEX IF NOT EXISTS idx_invo_name ON invocations(name);

CREATE TABLE IF NOT EXISTS archives (
  id INTEGER PRIMARY KEY,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  archived_at INTEGER NOT NULL,
  original_path TEXT NOT NULL,
  archive_path TEXT NOT NULL UNIQUE,
  use_count_at_archive INTEGER,
  last_used_at_archive INTEGER
);
CREATE INDEX IF NOT EXISTS idx_arch_type_name ON archives(type, name);
