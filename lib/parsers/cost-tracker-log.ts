import { existsSync } from "node:fs";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

export type ToolInvocationRow = {
  timestamp: number;
  tool: string;
  command: string | null;
};

const LINE_RE = /^\[([^\]]+)\]\s+(?:tool=(\S+)\s+command=(.*)|(.*))$/;

export async function* parseCostTrackerLog(
  path: string,
  startByte = 0,
): AsyncIterable<{ row: ToolInvocationRow; nextByte: number }> {
  if (!existsSync(path)) return;
  const stream = createReadStream(path, { start: startByte, encoding: "utf8" });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let consumed = startByte;
  for await (const line of rl) {
    consumed += Buffer.byteLength(line, "utf8") + 1;
    if (!line.trim()) continue;
    const m = line.match(LINE_RE);
    if (!m) continue;
    const ts = Date.parse(m[1]);
    if (!Number.isFinite(ts)) continue;
    if (m[2]) {
      yield {
        row: { timestamp: ts, tool: m[2], command: m[3] ?? null },
        nextByte: consumed,
      };
    } else if (m[4]) {
      yield {
        row: { timestamp: ts, tool: "unknown", command: m[4] },
        nextByte: consumed,
      };
    }
  }
}
