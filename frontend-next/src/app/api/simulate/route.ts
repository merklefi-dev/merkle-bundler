import { NextResponse } from "next/server";
import { preflightUserOp } from "../../../lib/preflight";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const raw = body?.userOp;
    if (!Array.isArray(raw) || raw.length !== 9) {
      return NextResponse.json({ ok: false, stage: "input", reason: "invalid userOp" }, { status: 400 });
    }
    const result = await preflightUserOp(raw);
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, stage: "server", reason: String(e?.message || e).slice(0, 300) },
      { status: 500 }
    );
  }
}
