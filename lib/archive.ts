import { existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { ARCHIVE_DIR, CLAUDE_HOME, archiveTypeDir, inventoryItemPath } from "./claude-paths";
import { getDb } from "./db/client";

export type InventoryType = "skill" | "agent" | "command";

const VALID_TYPES = new Set<InventoryType>(["skill", "agent", "command"]);
const NAME_RE = /^[A-Za-z0-9._-]+$/;

export class ArchiveError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function assertSafe(type: string, name: string): asserts type is InventoryType {
  if (!VALID_TYPES.has(type as InventoryType)) {
    throw new ArchiveError(`invalid type: ${type}`);
  }
  if (!NAME_RE.test(name)) {
    throw new ArchiveError(`invalid name: ${name}`);
  }
}

function ensureUnderClaudeHome(target: string): void {
  const abs = resolve(target);
  const home = resolve(CLAUDE_HOME);
  if (!abs.startsWith(home + sep) && abs !== home) {
    throw new ArchiveError(`path escapes ~/.claude: ${target}`, 403);
  }
}

export type ArchiveResult = {
  id: number;
  archive_path: string;
  original_path: string;
};

export function archiveItem(type: string, name: string): ArchiveResult {
  assertSafe(type, name);
  const original = inventoryItemPath(type, name);
  ensureUnderClaudeHome(original);
  if (!existsSync(original)) {
    throw new ArchiveError(`not found: ${original}`, 404);
  }
  const ts = Date.now();
  const archiveBase = archiveTypeDir(type);
  mkdirSync(archiveBase, { recursive: true });
  const ext = type === "skill" ? "" : ".md";
  const baseName = type === "skill" ? name : name; // keep raw name; ext appended
  const archivePath = `${archiveBase}/${baseName}__${ts}${ext}`;
  ensureUnderClaudeHome(archivePath);

  // Capture stats before move
  const db = getDb();
  const stats = db
    .prepare(
      `SELECT COUNT(*) AS use_count, MAX(timestamp) AS last_used
       FROM invocations
       WHERE type IN ('slash', ?) AND name = ?`,
    )
    .get(type, name) as { use_count: number; last_used: number | null };

  renameSync(original, archivePath);

  const insert = db.prepare(
    `INSERT INTO archives (type, name, archived_at, original_path, archive_path,
                           use_count_at_archive, last_used_at_archive)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const info = insert.run(
    type,
    name,
    ts,
    original,
    archivePath,
    stats.use_count,
    stats.last_used,
  );
  // Remove from current inventory list
  db.prepare(`DELETE FROM inventory_items WHERE type = ? AND name = ?`).run(type, name);

  return {
    id: Number(info.lastInsertRowid),
    archive_path: archivePath,
    original_path: original,
  };
}

export type RestoreResult = { type: string; name: string; restored_path: string };

export function restoreArchive(id: number): RestoreResult {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT id, type, name, original_path, archive_path FROM archives WHERE id = ?`,
    )
    .get(id) as
    | { id: number; type: string; name: string; original_path: string; archive_path: string }
    | undefined;
  if (!row) throw new ArchiveError(`archive not found: ${id}`, 404);
  ensureUnderClaudeHome(row.original_path);
  ensureUnderClaudeHome(row.archive_path);
  if (!existsSync(row.archive_path)) {
    throw new ArchiveError(`archive file missing on disk: ${row.archive_path}`, 410);
  }
  if (existsSync(row.original_path)) {
    throw new ArchiveError(
      `target already exists, cannot restore: ${row.original_path}`,
      409,
    );
  }
  mkdirSync(dirname(row.original_path), { recursive: true });
  renameSync(row.archive_path, row.original_path);
  db.prepare(`DELETE FROM archives WHERE id = ?`).run(id);
  return { type: row.type, name: row.name, restored_path: row.original_path };
}

export function deleteArchive(id: number): { deleted_path: string } {
  const db = getDb();
  const row = db
    .prepare(`SELECT id, archive_path FROM archives WHERE id = ?`)
    .get(id) as { id: number; archive_path: string } | undefined;
  if (!row) throw new ArchiveError(`archive not found: ${id}`, 404);
  ensureUnderClaudeHome(row.archive_path);
  // Sanity: must live under ARCHIVE_DIR specifically
  const archiveRoot = resolve(ARCHIVE_DIR);
  if (!resolve(row.archive_path).startsWith(archiveRoot + sep)) {
    throw new ArchiveError("refusing to delete file outside archive dir", 403);
  }
  if (existsSync(row.archive_path)) {
    const stat = statSync(row.archive_path);
    rmSync(row.archive_path, { recursive: stat.isDirectory(), force: true });
  }
  db.prepare(`DELETE FROM archives WHERE id = ?`).run(id);
  return { deleted_path: row.archive_path };
}
