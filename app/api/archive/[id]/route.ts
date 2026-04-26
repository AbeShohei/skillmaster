import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { deleteArchive, ArchiveError } from "@/lib/archive";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const numId = Number(id);
    if (!Number.isFinite(numId)) {
      return NextResponse.json({ error: "invalid id" }, { status: 400 });
    }
    const result = deleteArchive(numId);
    revalidatePath("/cleanup");
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    if (e instanceof ArchiveError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
