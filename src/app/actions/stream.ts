"use server";

import { and, asc, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { FX, cleanParams, defaultParams, fxOpen } from "@/data/streamFx";
import { STREAM_MODES, saveSettings } from "@/lib/settings";
import type { StreamMode } from "@/lib/settings";
import {
  MAX_CARDS,
  clearStreamerCookie,
  currentStreamer,
  endLiveForClosed,
  fireCard,
  forgetStreamMode,
  newToken,
  redeemLinkCode,
  setLive,
  setStreamerCookie,
} from "@/lib/stream";
import type { FireResult } from "@/lib/stream";

// ☠️ ทุกแอ็กชันในไฟล์นี้ทำงานในนามของ "สตรีมเมอร์ที่ถือคุกกี้" เท่านั้น
//    ไม่เกี่ยวกับบัญชีร้านค้า (users) เลย — คนละระบบล็อกอิน

async function mine() {
  const s = await currentStreamer();
  if (!s) throw new Error("ยังไม่ได้ผูกบัญชี");
  return s;
}

export type LinkState = { error?: string } | undefined;

/** กรอกรหัส 6 หลักที่ขอจากในเกม */
export async function linkAction(_prev: LinkState, form: FormData): Promise<LinkState> {
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (code.length !== 6) return { error: "รหัสต้องเป็นตัวเลข 6 หลัก" };
  const s = await redeemLinkCode(code);
  if (!s) return { error: "รหัสไม่ถูกต้อง หรือหมดอายุแล้ว — กด “ขอรหัสใหม่” ในเกมอีกครั้ง" };
  await setStreamerCookie(s.id);
  revalidatePath("/streamer");
  return undefined;
}

export async function logoutStreamAction() {
  await clearStreamerCookie();
  revalidatePath("/streamer");
}

/** ปุ่ม "เริ่มสตรีม / จบสตรีม" — ไม่กดเริ่ม ของขวัญจะไม่เข้าเกม */
export async function setLiveAction(live: boolean): Promise<{ ok: boolean; message?: string }> {
  const s = await mine();
  const r = await setLive(s, live);
  revalidatePath("/streamer");
  if (r === "closed") return { ok: false, message: "ระบบปิดใช้งานอยู่ — รอแอดมินเปิดก่อนนะ" };
  if (r === "blocked") return { ok: false, message: "บัญชีนี้ถูกระงับ" };
  return { ok: true };
}

/** เพิ่มการ์ดใหม่ = ได้ลิงก์ใหม่ 1 เส้นไปวางใน TikFinity */
export async function addCardAction(kind: string): Promise<{ ok: boolean; message?: string; id?: number }> {
  const s = await mine();
  if (!fxOpen(kind)) return { ok: false, message: "ไม่มีเอฟเฟกต์นี้" };
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.streamCards)
    .where(eq(schema.streamCards.streamerId, s.id));
  if (n >= MAX_CARDS) return { ok: false, message: `การ์ดเต็มแล้ว (สูงสุด ${MAX_CARDS} ใบ)` };
  const [row] = await db
    .insert(schema.streamCards)
    .values({ streamerId: s.id, kind, params: defaultParams(kind), cooldownSec: 5, sortOrder: n })
    .returning({ id: schema.streamCards.id });
  revalidatePath("/streamer");
  return { ok: true, id: row.id };
}

export async function saveCardAction(
  id: number,
  patch: { params?: Record<string, string | number>; cooldownSec?: number; enabled?: boolean },
): Promise<{ ok: boolean; message?: string }> {
  const s = await mine();
  const db = await getDb();
  const [card] = await db
    .select()
    .from(schema.streamCards)
    .where(and(eq(schema.streamCards.id, id), eq(schema.streamCards.streamerId, s.id)))
    .limit(1);
  if (!card) return { ok: false, message: "ไม่พบการ์ดนี้" };
  const set: Partial<typeof schema.streamCards.$inferInsert> = {};
  if (patch.params) set.params = cleanParams(card.kind, patch.params);
  if (patch.cooldownSec !== undefined) set.cooldownSec = Math.min(600, Math.max(1, Math.round(patch.cooldownSec)));
  if (patch.enabled !== undefined) set.enabled = patch.enabled;
  if (Object.keys(set).length) await db.update(schema.streamCards).set(set).where(eq(schema.streamCards.id, id));
  revalidatePath("/streamer");
  return { ok: true };
}

export async function deleteCardAction(id: number) {
  const s = await mine();
  const db = await getDb();
  await db.delete(schema.streamCards).where(and(eq(schema.streamCards.id, id), eq(schema.streamCards.streamerId, s.id)));
  revalidatePath("/streamer");
}

/** ปุ่ม "ลองเล่น" — ยิงเข้าเกมทันทีโดยไม่สนคูลดาวน์ และไม่ต้องกดเริ่มสตรีม */
export async function testCardAction(id: number): Promise<{ result: FireResult }> {
  const s = await mine();
  const result = await fireCard({ robloxId: s.robloxId, cardId: id, source: "test", ignoreCooldown: true });
  revalidatePath("/streamer");
  return { result };
}

/** ลิงก์หลุด (เช่นเผลอโชว์จอตอนตั้งค่า) → เปลี่ยนใหม่ทั้งหมด ลิงก์เก่าใช้ไม่ได้ทันที */
export async function rotateTokenAction() {
  const s = await mine();
  const db = await getDb();
  await db.update(schema.streamers).set({ token: newToken() }).where(eq(schema.streamers.id, s.id));
  revalidatePath("/streamer");
}

/** การ์ดทั้งหมดของสตรีมเมอร์ที่ล็อกอินอยู่ */
export async function listMyCards() {
  const s = await currentStreamer();
  if (!s) return [];
  const db = await getDb();
  return db
    .select()
    .from(schema.streamCards)
    .where(eq(schema.streamCards.streamerId, s.id))
    .orderBy(asc(schema.streamCards.sortOrder), asc(schema.streamCards.id));
}

/** log ล่าสุดของตัวเอง (ให้สตรีมเมอร์ดูว่าของขวัญเข้าไหม) */
export async function myRecentLog(limit = 25) {
  const s = await currentStreamer();
  if (!s) return [];
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.streamLog)
    .where(eq(schema.streamLog.streamerId, s.id))
    .orderBy(sql`${schema.streamLog.id} desc`)
    .limit(limit);
  return rows.map((r) => ({ ...r, label: FX[r.kind] ? `${FX[r.kind].icon} ${FX[r.kind].label}` : r.note || "—" }));
}

// ───────────────────────────── ฝั่งแอดมิน ─────────────────────────────

/** แอดมินปิด/เปิดสิทธิ์ใช้ระบบของสตรีมเมอร์คนหนึ่ง */
export async function blockStreamerAction(id: number, blocked: boolean) {
  await requireAdmin();
  const db = await getDb();
  await db
    .update(schema.streamers)
    .set({ blocked, live: blocked ? false : undefined })
    .where(eq(schema.streamers.id, id));
  revalidatePath("/admin/stream");
}

/** แอดมินตั้งผู้ทดสอบ — ใช้ได้ตอนระบบอยู่ในโหมด "เฉพาะผู้ทดสอบ" */
export async function setTesterAction(id: number, tester: boolean) {
  await requireAdmin();
  const db = await getDb();
  await db.update(schema.streamers).set({ tester }).where(eq(schema.streamers.id, id));
  if (!tester) await endLiveForClosed().catch(() => {});
  revalidatePath("/admin/stream");
}

/** สวิตช์ใหญ่ของระบบ: เปิดใช้งาน / เฉพาะผู้ทดสอบ / ปิด */
export async function setStreamModeAction(mode: string): Promise<{ ok: boolean; kicked?: number }> {
  await requireAdmin();
  if (!STREAM_MODES.includes(mode as StreamMode)) return { ok: false };
  await saveSettings({ streamMode: mode as StreamMode });
  forgetStreamMode();
  const kicked = await endLiveForClosed().catch(() => 0); // ใครกำลังไลฟ์อยู่แล้วหมดสิทธิ์ ต้องหลุดเดี๋ยวนี้
  revalidatePath("/admin/stream");
  revalidatePath("/streamer");
  return { ok: true, kicked };
}
