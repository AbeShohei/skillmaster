import chokidar from "chokidar";
import { join } from "node:path";
import { existsSync, statSync } from "node:fs";
import { PATHS, CLAUDE_HOME } from "../claude-paths";
import { fullScan } from "./full-scan";
import { getDb } from "../db/client";

let started = false;
let scanning = false;
let pendingScan = false;

async function safeScan() {
  if (scanning) {
    pendingScan = true;
    return;
  }
  scanning = true;
  try {
    const db = getDb();
    const before = Date.now();
    const counts = await fullScan(db);
    const dur = Date.now() - before;
    const total = counts.events + counts.cost_records + counts.tool_invocations + counts.user_messages;
    if (total > 0) {
      console.log(`[indexer] incremental: +${total} rows in ${dur}ms`);
    }
  } catch (err) {
    console.error("[indexer] scan error:", err);
  } finally {
    scanning = false;
    if (pendingScan) {
      pendingScan = false;
      setTimeout(safeScan, 500);
    }
  }
}

export function startWatcher(): void {
  if (started) return;
  started = true;

  const targets = [
    PATHS.metricsCosts,
    PATHS.costTrackerLog,
    PATHS.historyJsonl,
    PATHS.homunculusProjects,
    join(PATHS.projects, "**/*.jsonl"),
    join(PATHS.skills, "**/SKILL.md"),
    PATHS.agents,
    PATHS.commands,
    PATHS.plans,
    PATHS.todos,
    PATHS.pluginsInstalled,
  ];

  const watcher = chokidar.watch(targets, {
    ignoreInitial: true,
    persistent: true,
    awaitWriteFinish: { stabilityThreshold: 200, pollInterval: 100 },
    ignored: ["**/.DS_Store", "**/node_modules/**", "**/.skillmaster-archive/**"],
  });

  let debounce: ReturnType<typeof setTimeout> | null = null;
  const trigger = () => {
    if (debounce) clearTimeout(debounce);
    debounce = setTimeout(safeScan, 800);
  };

  watcher.on("add", trigger).on("change", trigger).on("unlink", trigger).on("error", (err) => {
    console.error("[watcher] error:", err);
  });

  console.log(`[watcher] started on ${CLAUDE_HOME}`);
}
