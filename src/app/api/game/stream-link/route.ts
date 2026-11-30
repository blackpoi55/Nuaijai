import { timingSafeEqual } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { issueLinkCode, streamMode } from "@/lib/stream";

// เรียกจากเซิร์ฟเวอร์เกม (HttpService) เท่านั้น — ต้องมี header x-api-key = GAME_API_KEY
// ยิงตอนผู้เล่น "กดปุ่ม" ในแอปสตรีมเมอร์เท่านั้น — ห้ามมีลูป ห้าม poll
//
// body { action: "code",   userId, name?, displayName? } → { ok, code: "123456", ttl: 600 }
// body { action: "status", userId }                      → { ok, linked, live, cards, mode, tester }
// body { action: "status", userIds: [..] }                → { ok, live: [robloxId..] }  (เกมถามรวดเดียวตอนคนเข้าเซิร์ฟ)

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const want = process.env.GAME_API_KEY ?? "";
  const got = req.headers.get("x-api-key") ?? "";
  if (want.length < 16 || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

const cleanName = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_]{3,20}$/.test(v) ? v : null);
const cleanDisplay = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 40) : null);

export async function POST(req: Request) {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "auth" }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad" }, { status: 400 });
  }

  const action = typeof body?.action === "string" ? body.action : "code";
  const db = await getDb();

  // เกมถามรวดเดียวตอนมีคนเข้าเซิร์ฟ: ใครในกลุ่มนี้กำลังสตรีมอยู่บ้าง (1 คำขอต่อชุด ไม่ใช่ต่อคน)
  if (action === "status" && Array.isArray(body?.userIds)) {
    const ids = (body.userIds as unknown[])
      .map((v) => Number(v))
      .filter((n) => Number.isSafeInteger(n) && n > 0)
      .slice(0, 100);
    if (ids.length === 0) return NextResponse.json({ ok: true, live: [] });
    const rows = await db
      .select({ robloxId: schema.streamers.robloxId })
      .from(schema.streamers)
      .where(and(eq(schema.streamers.live, true), inArray(schema.streamers.robloxId, ids)));
    return NextResponse.json({ ok: true, live: rows.map((r) => r.robloxId) });
  }

  const userId = Number(body?.userId);
  if (!Number.isSafeInteger(userId) || userId <= 0) return NextResponse.json({ ok: false, error: "bad" });

  if (action === "status") {
    const mode = await streamMode();
    const [s] = await db.select().from(schema.streamers).where(eq(schema.streamers.robloxId, userId)).limit(1);
    if (!s) return NextResponse.json({ ok: true, linked: false, live: false, cards: 0, mode });
    const rows = await db.select({ id: schema.streamCards.id }).from(schema.streamCards).where(eq(schema.streamCards.streamerId, s.id));
    return NextResponse.json({ ok: true, linked: true, live: s.live, blocked: s.blocked, cards: rows.length, mode, tester: s.tester });
  }

  if (action !== "code") return NextResponse.json({ ok: false, error: "bad" });

  // แอดมินปิดระบบไว้ → ไม่ต้องแจกรหัสผูกบัญชีให้เสียเวลา (โหมดเฉพาะผู้ทดสอบยังผูกได้ แค่ยิงไม่ได้)
  if ((await streamMode()) === "off") return NextResponse.json({ ok: false, error: "closed" });

  try {
    const r = await issueLinkCode(userId, cleanName(body?.name), cleanDisplay(body?.displayName));
    return NextResponse.json({ ok: true, code: r.code, ttl: r.ttl });
  } catch {
    return NextResponse.json({ ok: false, error: "busy" }, { status: 503 });
  }
}

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "auth" }, { status: 401 });
  return NextResponse.json({ ok: true, pong: Date.now() });
}
