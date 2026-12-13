import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { couponLabel, normalizeCoupon } from "./coupons";
import { getSettings } from "./settings";

/** ป้ายโฆษณาคูปองหน้าแรก: แอดมินเลือกคูปองที่จะโชว์ในหน้า /admin/coupons (settings.promoCoupon) */
export type Promo = {
  code: string;
  label: string; // "ลด 20%"
  minBaht: number;
  expiresAt: string | null;
  left: number; // เหลือกี่สิทธิ์
  total: number;
  theme: "christmas" | "plain";
  /** คนที่ล็อกอินอยู่ใช้ไปหรือยัง • guest = ยังไม่ได้ล็อกอิน */
  mine: { state: "guest" } | { state: "unused" } | { state: "used"; savedBaht: number; at: string; orderId: number | null };
};

export async function getPromo(userId: number | null): Promise<Promo | null> {
  const code = normalizeCoupon((await getSettings()).promoCoupon);
  if (!code) return null;
  const db = await getDb();
  const [c] = await db.select().from(schema.coupons).where(eq(schema.coupons.code, code)).limit(1);
  // คูปองแต้มฟรีหรือคูปองส่วนตัว ไม่ให้ขึ้นป้าย • ปิดหรือหมดอายุแล้วป้ายหายเอง
  if (!c || !c.active || c.kind !== "discount" || c.ownerId || (c.expiresAt && c.expiresAt <= new Date())) return null;

  let mine: Promo["mine"] = { state: "guest" };
  if (userId) {
    const [r] = await db
      .select()
      .from(schema.couponRedemptions)
      .where(and(eq(schema.couponRedemptions.couponId, c.id), eq(schema.couponRedemptions.userId, userId)))
      .limit(1);
    mine = r ? { state: "used", savedBaht: r.amount, at: r.createdAt.toISOString(), orderId: r.orderId } : { state: "unused" };
  }
  return {
    code: c.code,
    label: couponLabel(c),
    minBaht: c.minBaht,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    left: Math.max(0, c.maxUses - c.usedCount),
    total: c.maxUses,
    theme: /XMAS|CHRISTMAS|NOEL/.test(c.code) ? "christmas" : "plain",
    mine,
  };
}
