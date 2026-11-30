import "server-only";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { FX, cleanParams } from "@/data/streamFx";
import { getSettings } from "@/lib/settings";
import type { StreamMode } from "@/lib/settings";
import type { Streamer } from "@/db/schema";

// 📡 ระบบสตรีมเมอร์ TikTok ของเหนื่อยใจ
//
//   TikTok LIVE → TikFinity ("Trigger WebHook") → /api/stream/hook/<uid>/<token>/<cardId>
//   → เช็กการ์ด + คูลดาวน์ (atomic ใน Postgres) → Open Cloud MessagingService (NH_StreamFx)
//   → add-on StreamFx ในเซิร์ฟที่สตรีมเมอร์อยู่ → เอฟเฟกต์บนตัวสตรีมเมอร์คนเดียว
//
// ☠️ ห้ามให้เงิน/ไอเทมจากของขวัญ TikTok · ☠️ ห้ามรับชื่อ/ข้อความคนดูเข้าเกม (hook ไม่อ่าน body เลย)
// ☠️ ไม่มี DataStore เข้ามาเกี่ยวเลย — เกมเขียนอะไรไม่ได้นอกจากตอนผู้เล่นกดขอรหัสเอง (1 คำขอ/การกด)
// ☠️ ROBLOX_STREAM_API_KEY ควรเป็นคีย์แยกใบที่ให้สิทธิ์แค่ universe-messaging-service:publish

const UNIVERSE = () => process.env.ROBLOX_UNIVERSE_ID ?? "";
const CLOUD_KEY = () => process.env.ROBLOX_STREAM_API_KEY ?? process.env.ROBLOX_API_KEY ?? "";
const SECRET = () => process.env.STREAM_SECRET ?? process.env.GAME_API_KEY ?? "nuaijai-dev-secret";

export const TOPIC = "NH_StreamFx"; // ☠️ ตรงกับ Config.StreamTopic ในเกม
export const COOKIE = "nh_streamer";
const SESSION_DAYS = 30;
const CODE_TTL_MIN = 10;
export const MAX_CARDS = 60;
const MIN_GAP_MS = 1800; // เพดานรวมต่อสตรีมเมอร์ 1 คน: ยิงถี่กว่านี้ไม่ส่งเข้าเกม
const LOG_SPAM_MS = 8000; // ตอนโดนสแปม เขียน log ผลที่ถูกปัดทิ้งอย่างมากทุก 8 วิ

// ⏰ เวลาทุกค่าที่เอาไปเทียบกับ now() ต้องเขียนด้วยนาฬิกา "ของฐานข้อมูล" เท่านั้น
//    (เคยเจอจริง: นาฬิกาเครื่องช้ากว่า Neon 60 วิ แล้วคูลดาวน์กับตัวกันยิงรัวไม่ทำงานเลยสักอัน)
const dbNow = (plusSeconds = 0) =>
  (plusSeconds ? sql`now() + make_interval(secs => ${plusSeconds})` : sql`now()`) as unknown as Date;

export type FireResult = "ok" | "cooldown" | "rate" | "offline" | "disabled" | "blocked" | "closed" | "notfound" | "error";

// ───────────────────────── สวิตช์แอดมิน (เปิด / เฉพาะผู้ทดสอบ / ปิด) ─────────────────────────
// เก็บค่าไว้ในหัว 10 วิ เพื่อไม่ต้องถามฐานข้อมูลทุกครั้งที่ของขวัญเข้ามา
// (กดสวิตช์แล้วมีผลทันทีกับเครื่องที่กด ส่วนเครื่องอื่นของ Vercel ช้าได้ไม่เกิน 10 วิ)

const MODE_TTL_MS = 10_000;
let modeCache: { at: number; mode: StreamMode } | null = null;

export async function streamMode(): Promise<StreamMode> {
  if (modeCache && Date.now() - modeCache.at < MODE_TTL_MS) return modeCache.mode;
  const { streamMode: mode } = await getSettings();
  modeCache = { at: Date.now(), mode };
  return mode;
}

/** เรียกหลังแอดมินกดสวิตช์ — ให้ค่าใหม่มีผลทันทีไม่ต้องรอหมดอายุ */
export function forgetStreamMode() {
  modeCache = null;
}

/** คนนี้ใช้ระบบได้ไหมตามสวิตช์แอดมิน (ปิด = ไม่มีใครได้ • เฉพาะผู้ทดสอบ = ต้องติดธงผู้ทดสอบ) */
export async function streamAllowed(s: { tester: boolean }): Promise<boolean> {
  const mode = await streamMode();
  return mode === "on" || (mode === "test" && s.tester);
}

// ───────────────────────────── คุกกี้สตรีมเมอร์ ─────────────────────────────
// เซ็นด้วย HMAC ไม่ต้องมีตาราง session เพิ่ม

const sign = (body: string) => createHmac("sha256", SECRET()).update(body).digest("base64url");

function seal(streamerId: number) {
  const body = `${streamerId}.${Date.now() + SESSION_DAYS * 86400_000}`;
  return `${body}.${sign(body)}`;
}

function unseal(raw: string | undefined): number | null {
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  if (i <= 0) return null;
  const body = raw.slice(0, i);
  const got = Buffer.from(raw.slice(i + 1));
  const want = Buffer.from(sign(body));
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const [id, exp] = body.split(".");
  if (!(Number(exp) > Date.now())) return null;
  const n = Number(id);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function setStreamerCookie(streamerId: number) {
  const jar = await cookies();
  jar.set(COOKIE, seal(streamerId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(Date.now() + SESSION_DAYS * 86400_000),
  });
}

export async function clearStreamerCookie() {
  (await cookies()).delete(COOKIE);
}

/** สตรีมเมอร์ที่ล็อกอินอยู่ (อ่านจากคุกกี้) */
export async function currentStreamer(): Promise<Streamer | null> {
  const jar = await cookies();
  const id = unseal(jar.get(COOKIE)?.value);
  if (!id) return null;
  const db = await getDb();
  const [row] = await db.select().from(schema.streamers).where(eq(schema.streamers.id, id)).limit(1);
  return row ?? null;
}

// ───────────────────────────── รหัสผูกบัญชี 6 หลัก ─────────────────────────────

const sixDigits = () => String(randomInt(100000, 1000000));

/** เกมเรียกตอนผู้เล่นกด "ขอรหัส" — 1 คำขอต่อการกด ไม่มี polling */
export async function issueLinkCode(robloxId: number, name: string | null, displayName: string | null) {
  const db = await getDb();
  // ล้างรหัสเก่าของคนนี้ทิ้งก่อน (มีได้ทีละใบ) + เก็บกวาดรหัสที่หมดอายุไปแล้ว
  await db.delete(schema.streamLinkCodes).where(eq(schema.streamLinkCodes.robloxId, robloxId));
  await db.delete(schema.streamLinkCodes).where(sql`${schema.streamLinkCodes.expiresAt} < now() - interval '1 hour'`);
  for (let i = 0; i < 6; i++) {
    const code = sixDigits();
    const [row] = await db
      .insert(schema.streamLinkCodes)
      .values({ code, robloxId, name, displayName, expiresAt: dbNow(CODE_TTL_MIN * 60) })
      .onConflictDoNothing()
      .returning({ code: schema.streamLinkCodes.code });
    if (row) return { code: row.code, ttl: CODE_TTL_MIN * 60 };
  }
  throw new Error("code-collision");
}

/** เว็บเรียกตอนกรอกรหัส → สร้าง/อัปเดตสตรีมเมอร์แล้วให้คุกกี้ */
export async function redeemLinkCode(raw: unknown): Promise<Streamer | null> {
  const code = typeof raw === "string" ? raw.replace(/\D/g, "") : "";
  if (code.length !== 6) return null;
  const db = await getDb();
  const [used] = await db
    .update(schema.streamLinkCodes)
    .set({ usedAt: dbNow() })
    .where(and(eq(schema.streamLinkCodes.code, code), isNull(schema.streamLinkCodes.usedAt), sql`${schema.streamLinkCodes.expiresAt} > now()`))
    .returning();
  if (!used) return null;

  const [row] = await db
    .insert(schema.streamers)
    .values({ robloxId: used.robloxId, name: used.name, displayName: used.displayName, token: newToken() })
    .onConflictDoUpdate({
      target: schema.streamers.robloxId,
      set: { name: used.name, displayName: used.displayName, lastSeenAt: dbNow() },
    })
    .returning();
  await db.delete(schema.streamLinkCodes).where(eq(schema.streamLinkCodes.code, code));
  return row ?? null;
}

export const newToken = () => randomBytes(18).toString("base64url");

// ───────────────────────────── Open Cloud ─────────────────────────────

/** ส่งข้อความเข้าเกม — ตกหล่นได้ (best effort) แต่ของเราไม่มีมูลค่าเลยรับได้ */
async function publish(payload: Record<string, unknown>): Promise<boolean> {
  const universe = UNIVERSE();
  const key = CLOUD_KEY();
  if (!universe || !key) throw new Error("ROBLOX_UNIVERSE_ID / ROBLOX_STREAM_API_KEY ไม่ได้ตั้งค่า");
  const message = JSON.stringify(payload);
  if (message.length > 900) throw new Error("payload ใหญ่เกิน"); // เพดานจริงของ Roblox คือ 1 KiB
  const res = await fetch(`https://apis.roblox.com/cloud/v2/universes/${universe}:publishMessage`, {
    method: "POST",
    headers: { "x-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ topic: TOPIC, message }),
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  return res.ok;
}

// ───────────────────────────── ยิงเอฟเฟกต์ ─────────────────────────────

async function writeLog(
  streamerId: number | null,
  cardId: number | null,
  kind: string,
  result: FireResult,
  source: string,
  note = "",
) {
  const db = await getDb();
  await db.insert(schema.streamLog).values({ streamerId, cardId, kind, result, source, note }).catch(() => {});
}

/**
 * หัวใจของระบบ: ตรวจสิทธิ์ → คูลดาวน์การ์ด (atomic) → เพดานรวมต่อคน → ส่งเข้าเกม → เขียน log
 * ใช้ทั้ง webhook ของ TikFinity และปุ่ม "ลองเล่น" ในเว็บ
 */
export async function fireCard(opts: {
  robloxId: number;
  token?: string; // มาจาก URL (ทาง webhook) — ปุ่มลองเล่นใช้คุกกี้แทน
  cardId: number;
  source: "hook" | "test";
  ignoreCooldown?: boolean;
}): Promise<FireResult> {
  const db = await getDb();
  const [s] = await db.select().from(schema.streamers).where(eq(schema.streamers.robloxId, opts.robloxId)).limit(1);
  if (!s) return "notfound";
  if (opts.token !== undefined) {
    const got = Buffer.from(opts.token);
    const want = Buffer.from(s.token);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return "notfound";
  }
  if (s.blocked) {
    await throttledLog(s, null, "", "blocked", opts.source);
    return "blocked";
  }
  if (!(await streamAllowed(s))) {
    await throttledLog(s, null, "", "closed", opts.source);
    return "closed";
  }

  const [card] = await db
    .select()
    .from(schema.streamCards)
    .where(and(eq(schema.streamCards.id, opts.cardId), eq(schema.streamCards.streamerId, s.id)))
    .limit(1);
  if (!card) return "notfound";
  if (!card.enabled) {
    await throttledLog(s, card.id, card.kind, "disabled", opts.source);
    return "disabled";
  }
  if (!FX[card.kind]) return "notfound";
  if (!s.live && opts.source === "hook") {
    await throttledLog(s, card.id, card.kind, "offline", opts.source);
    return "offline";
  }

  // คูลดาวน์ของการ์ด — ทำใน SQL ครั้งเดียว เลยไม่ชนกันแม้ Vercel จะรันหลายตัวพร้อมกัน
  if (!opts.ignoreCooldown) {
    const [hit] = await db
      .update(schema.streamCards)
      .set({ lastFiredAt: dbNow(), fireCount: sql`${schema.streamCards.fireCount} + 1` })
      .where(
        and(
          eq(schema.streamCards.id, card.id),
          sql`(${schema.streamCards.lastFiredAt} is null or ${schema.streamCards.lastFiredAt} < now() - make_interval(secs => ${schema.streamCards.cooldownSec}))`,
        ),
      )
      .returning({ id: schema.streamCards.id });
    if (!hit) {
      await throttledLog(s, card.id, card.kind, "cooldown", opts.source);
      return "cooldown";
    }
  }

  // เพดานรวมต่อสตรีมเมอร์ 1 คน — กันของขวัญรัว ๆ ถล่มเซิร์ฟเกม
  const [slot] = await db
    .update(schema.streamers)
    .set({ lastFireAt: dbNow(), fireCount: sql`${schema.streamers.fireCount} + 1`, lastSeenAt: dbNow() })
    .where(
      and(
        eq(schema.streamers.id, s.id),
        sql`(${schema.streamers.lastFireAt} is null or ${schema.streamers.lastFireAt} < now() - make_interval(secs => ${MIN_GAP_MS / 1000}))`,
      ),
    )
    .returning({ id: schema.streamers.id });
  if (!slot) {
    await throttledLog(s, card.id, card.kind, "rate", opts.source);
    return "rate";
  }

  try {
    const ok = await publish({
      u: s.robloxId,
      k: card.kind,
      p: cleanParams(card.kind, card.params),
      i: randomBytes(5).toString("hex"),
      t: opts.source === "test" ? 1 : 0,
    });
    await writeLog(s.id, card.id, card.kind, ok ? "ok" : "error", opts.source, ok ? "" : "Roblox ตอบไม่ 200");
    if (ok) await bumpSession(s.id);
    return ok ? "ok" : "error";
  } catch (e) {
    await writeLog(s.id, card.id, card.kind, "error", opts.source, e instanceof Error ? e.message.slice(0, 120) : "error");
    return "error";
  }
}

/** ผลที่ถูกปัดทิ้ง เขียน log แบบหน่วง ๆ เพื่อไม่ให้สแปมของขวัญทำแถวท่วมฐานข้อมูล */
async function throttledLog(s: Streamer, cardId: number | null, kind: string, result: FireResult, source: string) {
  const db = await getDb();
  const [hit] = await db
    .update(schema.streamers)
    .set({ lastLogAt: dbNow() })
    .where(
      and(
        eq(schema.streamers.id, s.id),
        sql`(${schema.streamers.lastLogAt} is null or ${schema.streamers.lastLogAt} < now() - make_interval(secs => ${LOG_SPAM_MS / 1000}))`,
      ),
    )
    .returning({ id: schema.streamers.id });
  if (hit) await writeLog(s.id, cardId, kind, result, source, "รวมหลายครั้ง");
}

async function bumpSession(streamerId: number) {
  const db = await getDb();
  await db
    .update(schema.streamSessions)
    .set({ fires: sql`${schema.streamSessions.fires} + 1` })
    .where(and(eq(schema.streamSessions.streamerId, streamerId), isNull(schema.streamSessions.endedAt)))
    .catch(() => {});
}

// ───────────────────────────── เปิด/ปิดสตรีม ─────────────────────────────

export async function setLive(s: Streamer, live: boolean): Promise<"ok" | "closed" | "blocked"> {
  const db = await getDb();
  if (live === s.live) return "ok";
  if (live && s.blocked) return "blocked";
  if (live && !(await streamAllowed(s))) return "closed";
  await db
    .update(schema.streamers)
    .set({ live, liveSince: live ? dbNow() : null, lastSeenAt: dbNow() })
    .where(eq(schema.streamers.id, s.id));
  if (live) {
    await db.insert(schema.streamSessions).values({ streamerId: s.id });
  } else {
    await db
      .update(schema.streamSessions)
      .set({ endedAt: dbNow() })
      .where(and(eq(schema.streamSessions.streamerId, s.id), isNull(schema.streamSessions.endedAt)));
  }
  await writeLog(s.id, null, "", "ok", "live", live ? "เริ่มสตรีม" : "จบสตรีม");
  // บอกเกมทันที เพื่อให้ป้ายสถานะ "กำลังไลฟ์ TikTok" ข้างตัวขึ้น/หายตรงเวลา (ตกหล่นได้ เกมถามซ้ำตอนคนเข้าเซิร์ฟอยู่แล้ว)
  await publish({ u: s.robloxId, k: "live", p: { on: live ? 1 : 0 }, i: randomBytes(5).toString("hex") }).catch(() => {});
  return "ok";
}

/**
 * แอดมินกดปิดระบบ (หรือสลับไปโหมดเฉพาะผู้ทดสอบ) → ใครที่กำลังสตรีมอยู่แล้วไม่มีสิทธิ์ต่อ ต้องหลุดทันที
 * ไม่งั้นป้าย "กำลังไลฟ์ TikTok" ข้างตัวจะค้างอยู่ในเกม
 */
export async function endLiveForClosed(): Promise<number> {
  const db = await getDb();
  const mode = await streamMode();
  if (mode === "on") return 0;
  const rows = await db
    .select({ id: schema.streamers.id, robloxId: schema.streamers.robloxId, tester: schema.streamers.tester })
    .from(schema.streamers)
    .where(eq(schema.streamers.live, true))
    .limit(50);
  const out = rows.filter((r) => mode === "off" || !r.tester);
  if (out.length === 0) return 0;
  const ids = out.map((r) => r.id);
  await db.update(schema.streamers).set({ live: false, liveSince: null }).where(inArray(schema.streamers.id, ids));
  await db
    .update(schema.streamSessions)
    .set({ endedAt: dbNow() })
    .where(and(inArray(schema.streamSessions.streamerId, ids), isNull(schema.streamSessions.endedAt)));
  for (const r of out) {
    await writeLog(r.id, null, "", "closed", "live", "แอดมินปิดระบบ");
    await publish({ u: r.robloxId, k: "live", p: { on: 0 }, i: randomBytes(5).toString("hex") }).catch(() => {});
  }
  return out.length;
}

// ───────────────────────────── ลิงก์ webhook ─────────────────────────────

export function hookUrl(origin: string, robloxId: number, token: string, cardId: number) {
  return `${origin.replace(/\/$/, "")}/api/stream/hook/${robloxId}/${token}/${cardId}`;
}
