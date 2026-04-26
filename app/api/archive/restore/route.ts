import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { restoreArchive, ArchiveError } from "@/lib/archive";
import { fullScan } from "@/lib/indexer/full-scan";
import { getDb } from "@/lib/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { id?: number };
    if (!body.id) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }
    const result = restoreArchive(body.id);
    // Re-index inventory so the restored item shows up immediately
    await fullScan(getDb());
    revalidatePath("/cleanup");
    revalidatePath("/inventory");
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof ArchiveError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
