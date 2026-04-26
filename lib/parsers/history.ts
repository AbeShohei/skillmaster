import { existsSync } from "node:fs";
import { readJsonlLines } from "./jsonl";

export type UserMessageRow = {
  timestamp: number;
  session_id: string | null;
  project: string | null;
  display: string;
};

const SLASH_NAME_RE = /^\/([A-Za-z0-9_-]+)/;

export function extractSlashName(display: string): string | null {
  if (!display.startsWith("/")) return null;
  const m = display.match(SLASH_NAME_RE);
  return m?.[1] ?? null;
}

export async function* parseHistoryJsonl(
  path: string,
  startByte = 0,
): AsyncIterable<{ row: UserMessageRow; nextByte: number }> {
  if (!existsSync(path)) return;
  for await (const { line, nextByte } of readJsonlLines(path, startByte)) {
    try {
      const j = JSON.parse(line);
      const ts = Number(j.timestamp);
      if (!Number.isFinite(ts)) continue;
      yield {
        row: {
          timestamp: ts,
          session_id: j.sessionId ?? null,
          project: j.project ?? null,
          display: typeof j.display === "string" ? j.display : "",
        },
        nextByte,
      };
    } catch {
      continue;
    }
  }
}
