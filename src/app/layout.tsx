import type { Metadata, Viewport } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import { CartProvider } from "@/components/cart";
import { listBonusTiers } from "@/lib/bonus";
import { Nav } from "@/components/nav";
import { PushBanner } from "@/components/push-banner";
import { PwaProvider } from "@/components/pwa";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { vapidPublicKey } from "@/lib/notify";
import { listMyCoupons } from "@/lib/coupons";
import { getCurrentUser } from "@/lib/auth";
import { listOnSale } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import "./globals.css";

// 🔤 ฟอนต์เก็บไว้ในโปรเจกต์เอง (src/app/fonts) ไม่ได้ดึงจาก Google ตอนบิลด์
//    เคยเจอจริง 2026-11-30: Vercel ต่อ fonts.googleapis.com ไม่ติดตอนบิลด์ แล้วบิลด์ล้มทั้งงาน
//    ไฟล์มาจาก Google Fonts (Prompt, Noto Serif Thai — SIL Open Font License) แปลงเป็น woff2 แล้ว
const prompt = localFont({
  variable: "--font-prompt",
  display: "swap",
  fallback: ["Segoe UI", "system-ui", "sans-serif"],
  src: [
    { path: "./fonts/prompt-300.woff2", weight: "300", style: "normal" },
    { path: "./fonts/prompt-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/prompt-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/prompt-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/prompt-700.woff2", weight: "700", style: "normal" },
  ],
});

// หัวข้อ: ฟอนต์ไทยมีเชิง ให้ความรู้สึกพรีเมียม
const notoSerifThai = localFont({
  variable: "--font-serif",
  display: "swap",
  fallback: ["Georgia", "serif"],
  src: [
    { path: "./fonts/notoserifthai-400.woff2", weight: "400", style: "normal" },
    { path: "./fonts/notoserifthai-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/notoserifthai-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/notoserifthai-700.woff2", weight: "700", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: { default: "เหนื่อยใจ Pass Shop", template: "%s · เหนื่อยใจ Pass Shop" },
  description: "ซื้อพาสแมพเหนื่อยใจ เติมด้วยซองอั่งเปาหรือพร้อมเพย์ ได้โค้ดทันที",
  applicationName: "เหนื่อยใจ",
  appleWebApp: { capable: true, title: "เหนื่อยใจ", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#0a0908", viewportFit: "cover" };

async function unreadCount(userId: number) {
  const db = await getDb();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.notifications)
    .where(and(eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)));
  return n;
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, products, st, bonusTiers] = await Promise.all([getCurrentUser(), listOnSale(), getSettings(), listBonusTiers().catch(() => [])]);
  const [unread, myCoupons] = user ? await Promise.all([unreadCount(user.id), listMyCoupons(user.id)]) : [0, []];
  const navUser = user ? { name: user.displayName, points: user.points, admin: user.role === "admin", unread } : null;

  return (
    <html lang="th">
      <body className={`${prompt.variable} ${notoSerifThai.variable} font-sans`}>
        <div className="aurora">
          <i />
        </div>
        <PwaProvider userId={user?.id ?? null}>
        <CartProvider products={products} rate={st.robuxPerBaht} signedIn={!!user} points={user?.points ?? 0} myCoupons={myCoupons.filter((c) => c.kind === "discount")} bonusTiers={bonusTiers}>
          <Nav user={navUser} vapidKey={vapidPublicKey()} />
          {st.announcement && (
            <div className="border-b border-line bg-gradient-to-r from-transparent via-amber-200/10 to-transparent px-4 py-2 text-center text-sm text-champagne">
              {st.announcement}
            </div>
          )}
          <main className="overflow-x-clip pb-28 lg:pb-12">{children}</main>
          <footer className="mx-auto hidden max-w-6xl px-4 pb-12 lg:block">
            <div className="gold-rule mb-6" />
            <div className="flex items-center justify-between text-xs tracking-wide text-dim">
              <span>© {new Date().getFullYear()} เหนื่อยใจ</span>
              <Link href="/install" className="text-gold/80 hover:text-gold">
                ติดตั้งแอป
              </Link>
            </div>
          </footer>
        </CartProvider>
        {user && <PushBanner />}
        </PwaProvider>
      </body>
    </html>
  );
}
