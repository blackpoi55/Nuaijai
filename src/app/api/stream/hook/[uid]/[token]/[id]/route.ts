import { NextResponse } from "next/server";
import { fireCard } from "@/lib/stream";

// 🔗 ลิงก์สาธารณะสำหรับ TikFinity ("Trigger WebHook") — ลิงก์นี้คือกุญแจ ไม่มีคุกกี้
// ☠️ ไม่อ่าน body เลยโดยตั้งใจ: ชื่อ/ข้อความของคนดู TikTok ห้ามเข้ามาในเกมเด็ดขาด
// รับทั้ง GET และ POST เพราะ TikFinity ตั้งได้ทั้งสองแบบ

export const dynamic = "force-dynamic";

async function handle(_req: Request, ctx: { params: Promise<{ uid: string; token: string; id: string }> }) {
  const { uid, token, id } = await ctx.params;
  const robloxId = Number(uid);
  const cardId = Number(id);
  if (!Number.isSafeInteger(robloxId) || robloxId <= 0 || !Number.isSafeInteger(cardId) || cardId <= 0) {
    return NextResponse.json({ ok: false, reason: "notfound" }, { status: 404 });
  }
  try {
    const r = await fireCard({ robloxId, token, cardId, source: "hook" });
    if (r === "notfound") return NextResponse.json({ ok: false, reason: r }, { status: 404 });
    return NextResponse.json({ ok: r === "ok", reason: r });
  } catch {
    return NextResponse.json({ ok: false, reason: "error" }, { status: 503 });
  }
}

export const GET = handle;
export const POST = handle;
