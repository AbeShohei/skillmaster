import { NextResponse } from "next/server";
import { fullScan } from "@/lib/indexer/full-scan";
import { getDb } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const db = getDb();
  const t0 = Date.now();
  const counts = await fullScan(db);
  return NextResponse.json({ counts, durationMs: Date.now() - t0 });
}
