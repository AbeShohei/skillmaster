import { homedir } from "node:os";
import { join } from "node:path";

export const CLAUDE_HOME = process.env.CLAUDE_HOME || join(homedir(), ".claude");

export const ARCHIVE_DIR = join(CLAUDE_HOME, ".skillmaster-archive");

export const PATHS = {
  skills: join(CLAUDE_HOME, "skills"),
  agents: join(CLAUDE_HOME, "agents"),
  commands: join(CLAUDE_HOME, "commands"),
  projects: join(CLAUDE_HOME, "projects"),
  metricsCosts: join(CLAUDE_HOME, "metrics", "costs.jsonl"),
  costTrackerLog: join(CLAUDE_HOME, "cost-tracker.log"),
  bashCommandsLog: join(CLAUDE_HOME, "bash-commands.log"),
  historyJsonl: join(CLAUDE_HOME, "history.jsonl"),
  homunculusProjects: join(CLAUDE_HOME, "homunculus", "projects.json"),
  plans: join(CLAUDE_HOME, "plans"),
  todos: join(CLAUDE_HOME, "todos"),
  tasks: join(CLAUDE_HOME, "tasks"),
  sessions: join(CLAUDE_HOME, "sessions"),
  sessionData: join(CLAUDE_HOME, "session-data"),
  pluginsInstalled: join(CLAUDE_HOME, "plugins", "installed_plugins.json"),
  marketplace: join(CLAUDE_HOME, "marketplace.json"),
};

// Map inventory type → on-disk source path resolver
export function inventoryItemPath(type: "skill" | "agent" | "command", name: string): string {
  if (type === "skill") return join(PATHS.skills, name);
  if (type === "agent") return join(PATHS.agents, `${name}.md`);
  return join(PATHS.commands, `${name}.md`);
}

export function archiveTypeDir(type: "skill" | "agent" | "command"): string {
  return join(ARCHIVE_DIR, `${type}s`);
}
