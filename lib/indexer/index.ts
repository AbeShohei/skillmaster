import { getDb } from "../db/client";
import { fullScan } from "./full-scan";
import { startWatcher } from "./tail-watch";

let bootPromise: Promise<void> | null = null;

export async function bootIndexer(): Promise<void> {
  if (bootPromise) return bootPromise;
  bootPromise = (async () => {
    const db = getDb();
    console.log("[indexer] starting full scan...");
    const t0 = Date.now();
    const counts = await fullScan(db);
    console.log(
      `[indexer] full-scan complete in ${Date.now() - t0}ms: ` +
        `skills=${counts.skills} agents=${counts.agents} commands=${counts.commands} ` +
        `projects=${counts.projects} sessions=${counts.sessions} events=${counts.events} ` +
        `cost_records=${counts.cost_records} tool_invocations=${counts.tool_invocations} ` +
        `user_messages=${counts.user_messages} plans=${counts.plans} todos=${counts.todos} ` +
        `plugins=${counts.plugins} invocations=${counts.invocations}`,
    );
    startWatcher();
  })().catch((err) => {
    console.error("[indexer] boot failed:", err);
  });
  return bootPromise;
}
