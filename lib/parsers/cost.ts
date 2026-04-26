import { existsSync } from "node:fs";
import { readJsonlLines } from "./jsonl";

export type CostRow = {
  timestamp: number;
  session_id: string | null;
  model: string;
  input_tokens: number | null;
  output_tokens: number | null;
  estimated_cost_usd: number | null;
};

export async function* parseCostJsonl(
  path: string,
  startByte = 0,
): AsyncIterable<{ row: CostRow; nextByte: number }> {
  if (!existsSync(path)) return;
  for await (const { line, nextByte } of readJsonlLines(path, startByte)) {
    try {
      const j = JSON.parse(line);
      const ts = typeof j.timestamp === "string" ? Date.parse(j.timestamp) : Number(j.timestamp);
      if (!Number.isFinite(ts)) continue;
      yield {
        row: {
          timestamp: ts,
          session_id: j.session_id ?? null,
          model: j.model ?? "unknown",
          input_tokens: j.input_tokens ?? null,
          output_tokens: j.output_tokens ?? null,
          estimated_cost_usd: j.estimated_cost_usd ?? null,
        },
        nextByte,
      };
    } catch {
      continue;
    }
  }
}
