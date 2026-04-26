import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

export async function* readJsonlLines(path: string, startByte = 0): AsyncIterable<{ line: string; nextByte: number }> {
  const stream = createReadStream(path, { start: startByte, encoding: "utf8" });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  let consumed = startByte;
  for await (const line of rl) {
    consumed += Buffer.byteLength(line, "utf8") + 1; // +1 for newline
    if (!line.trim()) continue;
    yield { line, nextByte: consumed };
  }
}
