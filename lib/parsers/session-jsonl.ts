import { existsSync, readFileSync } from "node:fs";
import { join, basename, dirname } from "node:path";
import { readJsonlLines } from "./jsonl";

export type SessionEventRow = {
  session_id: string;
  parent_uuid: string | null;
  uuid: string;
  type: string;
  is_sidechain: number;
  agent_id: string | null;
  agent_type: string | null;
  tool_name: string | null;
  preview: string | null;
  raw_json: string;
  timestamp: number;
};

export type SessionMeta = {
  sessionId: string;
  startedAt: number | null;
  endedAt: number | null;
  cwd: string | null;
  messageCount: number;
};

const PREVIEW_LEN = 500;

function extractTimestamp(j: { timestamp?: unknown }): number | null {
  if (typeof j.timestamp === "string") {
    const t = Date.parse(j.timestamp);
    return Number.isFinite(t) ? t : null;
  }
  if (typeof j.timestamp === "number") return j.timestamp;
  return null;
}

function extractToolName(j: Record<string, unknown>): string | null {
  const msg = j.message as Record<string, unknown> | undefined;
  if (!msg) return null;
  const content = msg.content;
  if (Array.isArray(content)) {
    for (const part of content) {
      if (part && typeof part === "object") {
        const p = part as Record<string, unknown>;
        if (p.type === "tool_use" && typeof p.name === "string") return p.name;
      }
    }
  }
  return null;
}

export type InvocationCandidate = {
  type: "skill" | "agent";
  name: string;
};

// Pull skill / subagent_type names out of a tool_use event's input.
export function extractInvocationsFromEvent(j: Record<string, unknown>): InvocationCandidate[] {
  const msg = j.message as Record<string, unknown> | undefined;
  if (!msg) return [];
  const content = msg.content;
  if (!Array.isArray(content)) return [];
  const out: InvocationCandidate[] = [];
  for (const part of content) {
    if (!part || typeof part !== "object") continue;
    const p = part as Record<string, unknown>;
    if (p.type !== "tool_use") continue;
    const input = (p.input as Record<string, unknown>) || {};
    if (p.name === "Skill" && typeof input.skill === "string" && input.skill) {
      out.push({ type: "skill", name: input.skill });
    } else if (p.name === "Agent" && typeof input.subagent_type === "string" && input.subagent_type) {
      out.push({ type: "agent", name: input.subagent_type });
    }
  }
  return out;
}

function extractPreview(j: Record<string, unknown>): string | null {
  const msg = j.message as Record<string, unknown> | undefined;
  if (!msg) {
    const att = j.attachment as Record<string, unknown> | undefined;
    if (att && typeof att.hookName === "string") return `[hook] ${att.hookName}`;
    return null;
  }
  const content = msg.content;
  if (typeof content === "string") return content.slice(0, PREVIEW_LEN);
  if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const part of content) {
      if (typeof part === "string") parts.push(part);
      else if (part && typeof part === "object") {
        const p = part as Record<string, unknown>;
        if (typeof p.text === "string") parts.push(p.text);
        else if (p.type === "tool_use" && typeof p.name === "string") parts.push(`[tool_use] ${p.name}`);
        else if (p.type === "tool_result") parts.push("[tool_result]");
      }
    }
    return parts.join("\n").slice(0, PREVIEW_LEN);
  }
  return null;
}

function loadSubagentMeta(jsonlPath: string): Map<string, string> {
  const map = new Map<string, string>();
  const dir = dirname(jsonlPath);
  // If we're already inside a `subagents/` directory, scan it directly.
  // Otherwise, look at `<jsonlPath without .jsonl>/subagents/`.
  const subagentDir = basename(dir) === "subagents"
    ? dir
    : join(dir, basename(jsonlPath, ".jsonl"), "subagents");
  try {
    const { readdirSync } = require("node:fs") as typeof import("node:fs");
    if (!existsSync(subagentDir)) return map;
    for (const f of readdirSync(subagentDir)) {
      if (!f.endsWith(".meta.json")) continue;
      const id = f.replace(/^agent-/, "").replace(/\.meta\.json$/, "");
      try {
        const meta = JSON.parse(readFileSync(join(subagentDir, f), "utf8")) as Record<string, unknown>;
        if (typeof meta.agentType === "string") map.set(id, meta.agentType);
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
  return map;
}

export async function* parseSessionJsonl(
  path: string,
  startByte = 0,
): AsyncIterable<{ row: SessionEventRow; nextByte: number }> {
  if (!existsSync(path)) return;
  const subagentMeta = loadSubagentMeta(path);
  for await (const { line, nextByte } of readJsonlLines(path, startByte)) {
    try {
      const j = JSON.parse(line) as Record<string, unknown>;
      const sessionId = (j.sessionId as string) || basename(path, ".jsonl");
      const uuid = (j.uuid as string) || "";
      const type = (j.type as string) || "unknown";
      if (!uuid && type !== "permission-mode") continue;
      if (type === "permission-mode") continue;
      const ts = extractTimestamp(j);
      if (ts === null) continue;
      const agentId = (j.agentId as string) || null;
      yield {
        row: {
          session_id: sessionId,
          parent_uuid: (j.parentUuid as string) || null,
          uuid,
          type,
          is_sidechain: j.isSidechain ? 1 : 0,
          agent_id: agentId,
          agent_type: agentId ? subagentMeta.get(agentId) ?? null : null,
          tool_name: extractToolName(j),
          preview: extractPreview(j),
          raw_json: line,
          timestamp: ts,
        },
        nextByte,
      };
    } catch {
      continue;
    }
  }
}
