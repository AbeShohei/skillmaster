import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { archiveItem, ArchiveError } from "@/lib/archive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { type?: string; name?: string };
    if (!body.type || !body.name) {
      return NextResponse.json({ error: "type and name required" }, { status: 400 });
    }
    const result = archiveItem(body.type, body.name);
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
