import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";

export type InventoryRow = {
  type: "skill" | "agent" | "command";
  name: string;
  description: string | null;
  origin: string | null;
  model: string | null;
  tools_json: string | null;
  raw_md: string;
  source_path: string;
  mtime: number;
};

function readMarkdown(path: string): { data: Record<string, unknown>; content: string } | null {
  try {
    const raw = readFileSync(path, "utf8");
    const parsed = matter(raw);
    return { data: parsed.data as Record<string, unknown>, content: raw };
  } catch {
    return null;
  }
}

export function* parseSkills(skillsDir: string): Iterable<InventoryRow> {
  if (!existsSync(skillsDir)) return;
  for (const name of readdirSync(skillsDir)) {
    const file = join(skillsDir, name, "SKILL.md");
    if (!existsSync(file)) continue;
    const md = readMarkdown(file);
    if (!md) continue;
    const stat = statSync(file);
    const fm = md.data;
    yield {
      type: "skill",
      name: typeof fm.name === "string" ? fm.name : name,
      description: typeof fm.description === "string" ? fm.description : null,
      origin: typeof fm.origin === "string" ? fm.origin : null,
      model: null,
      tools_json: null,
      raw_md: md.content,
      source_path: file,
      mtime: stat.mtimeMs,
    };
  }
}

export function* parseAgents(agentsDir: string): Iterable<InventoryRow> {
  if (!existsSync(agentsDir)) return;
  for (const filename of readdirSync(agentsDir)) {
    if (!filename.endsWith(".md")) continue;
    const file = join(agentsDir, filename);
    const md = readMarkdown(file);
    if (!md) continue;
    const stat = statSync(file);
    const fm = md.data;
    const tools = Array.isArray(fm.tools) ? fm.tools : null;
    yield {
      type: "agent",
      name: typeof fm.name === "string" ? fm.name : filename.replace(/\.md$/, ""),
      description: typeof fm.description === "string" ? fm.description : null,
      origin: typeof fm.origin === "string" ? fm.origin : null,
      model: typeof fm.model === "string" ? fm.model : null,
      tools_json: tools ? JSON.stringify(tools) : null,
      raw_md: md.content,
      source_path: file,
      mtime: stat.mtimeMs,
    };
  }
}

export function* parseCommands(commandsDir: string): Iterable<InventoryRow> {
  if (!existsSync(commandsDir)) return;
  for (const filename of readdirSync(commandsDir)) {
    if (!filename.endsWith(".md")) continue;
    const file = join(commandsDir, filename);
    const md = readMarkdown(file);
    if (!md) continue;
    const stat = statSync(file);
    const fm = md.data;
    yield {
      type: "command",
      name: typeof fm.name === "string" ? fm.name : filename.replace(/\.md$/, ""),
      description: typeof fm.description === "string" ? fm.description : null,
      origin: typeof fm.origin === "string" ? fm.origin : null,
      model: null,
      tools_json: null,
      raw_md: md.content,
      source_path: file,
      mtime: stat.mtimeMs,
    };
  }
}
