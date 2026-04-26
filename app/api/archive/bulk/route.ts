import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { archiveItem, ArchiveError } from "@/lib/archive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json()) as { items?: Array<{ type: string; name: string }> };
  if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
    return NextResponse.json({ error: "items required" }, { status: 400 });
  }
  const results: Array<{ type: string; name: string; ok: boolean; error?: string }> = [];
  for (const item of body.items) {
    try {
      archiveItem(item.type, item.name);
      results.push({ type: item.type, name: item.name, ok: true });
    } catch (e) {
      const msg = e instanceof ArchiveError ? e.message : (e as Error).message;
      results.push({ type: item.type, name: item.name, ok: false, error: msg });
    }
  }
  revalidatePath("/cleanup");
  revalidatePath("/inventory");
  const ok = results.filter((r) => r.ok).length;
  return NextResponse.json({ ok, total: results.length, results });
}
