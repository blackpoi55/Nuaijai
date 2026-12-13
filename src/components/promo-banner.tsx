"use client";

import { BadgeCheck, Check, CircleDashed, Copy, LogIn, ShoppingBag, TicketX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatNumber } from "@/lib/pricing";
import type { Promo } from "@/lib/promo";
import { useCart } from "./cart";
import { Countdown, endLabel, thaiDay } from "./countdown";
import { copyText } from "./ui";

const THEMES = {
  christmas: { eyebrow: "🎄 Merry Christmas", title: "ส่วนลดคริสต์มาส", pc: "/promo/xmas-pc.webp", mobile: "/promo/xmas-mobile.webp" },
  plain: { eyebrow: "โปรโมชัน", title: "โค้ดส่วนลดพิเศษ", pc: null, mobile: null },
} as const;

/** ป้ายโฆษณาโค้ดส่วนลดบนสุดของหน้าแรก: กดคัดลอกได้ และบอกว่าเราใช้โค้ดนี้ไปหรือยัง */
export function PromoBanner({ promo }: { promo: Promo }) {
  const { count, openCartWithCoupon, requestCoupon, toast } = useCart();
  const [copied, setCopied] = useState(false);
  const t = THEMES[promo.theme];
  const used = promo.mine.state === "used";
  const full = !used && promo.left <= 0;
  const off = used || full;

  const copy = async () => {
    await copyText(promo.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  const use = () => {
    if (count > 0) return openCartWithCoupon(promo.code);
    // ตะกร้าว่าง: จำโค้ดไว้ใส่ให้ตอนเปิดตะกร้า แล้วพาไปเลือกของ
    requestCoupon(promo.code);
    toast(`เลือกของได้เลย เปิดตะกร้าแล้วโค้ด ${promo.code} จะใส่ให้เอง`);
    document.getElementById("passes")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      aria-label={`${t.title} ${promo.label}`}
      className={`relative mt-5 overflow-hidden rounded-[1.75rem] border sm:mt-7 sm:rounded-[2rem] ${t.pc ? "border-white/15 bg-[#0c1c36]" : "border-gold/30 bg-gradient-to-br from-gold/20 via-ink-2 to-ink-2"}`}
    >
      {t.pc && (
        <>
          <picture>
            <source media="(min-width: 768px)" srcSet={t.pc} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={t.mobile}
              alt=""
              className={`h-52 w-full object-cover object-[50%_75%] md:absolute md:inset-0 md:h-full md:object-[100%_35%] ${off ? "saturate-[.55]" : ""}`}
            />
          </picture>
          <div className="pointer-events-none absolute inset-x-0 top-28 h-24 bg-gradient-to-t from-[#0c1c36] to-transparent md:inset-0 md:h-full md:bg-gradient-to-r md:from-[#0a1730] md:via-[#0a1730]/75 md:via-45% md:to-transparent md:to-65%" />
        </>
      )}

      <div className={`relative p-5 sm:p-8 md:max-w-[58%] md:py-12 ${t.pc ? "-mt-6 md:mt-0" : ""}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-sm font-semibold text-champagne">{t.eyebrow}</p>
          <MyStatus promo={promo} full={full} />
        </div>

        <h2 className="mt-2 flex flex-wrap items-baseline gap-x-3 leading-tight">
          <span className="text-xl font-semibold sm:text-2xl">{t.title}</span>
          <span className="text-gradient whitespace-nowrap text-5xl font-bold sm:text-6xl">{promo.label}</span>
        </h2>

        {/* ตั๋วโค้ด: กดที่โค้ดหรือปุ่มก็คัดลอกได้ */}
        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={copy}
            aria-label={`คัดลอกโค้ด ${promo.code}`}
            className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl border-2 border-dashed bg-black/45 py-2 pl-4 pr-2 backdrop-blur transition hover:bg-black/60 active:scale-[.98] sm:flex-none sm:gap-6 ${off ? "border-white/25" : "border-gold/70"}`}
          >
            <span className={`truncate font-mono text-xl font-bold tracking-[0.14em] sm:text-2xl ${off ? "text-muted line-through decoration-2" : "text-champagne"}`}>{promo.code}</span>
            <span className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold ${copied ? "bg-leaf text-ink" : "bg-white/10 text-fg"}`} aria-live="polite">
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "คัดลอกแล้ว" : "คัดลอก"}
            </span>
          </button>
          {promo.mine.state === "guest" && !full ? (
            <Link href="/login?next=/" className="btn btn-primary w-full !px-6 !py-3 sm:w-auto">
              <LogIn className="size-4" /> เข้าสู่ระบบเพื่อใช้
            </Link>
          ) : !off ? (
            <button type="button" onClick={use} className="btn btn-primary w-full !px-6 !py-3 sm:w-auto">
              <ShoppingBag className="size-4" /> ใช้โค้ดเลย
            </button>
          ) : null}
        </div>

        <p className="mt-3.5 text-xs leading-relaxed text-fg/75 sm:text-sm">
          ใช้ได้คนละ 1 ครั้ง • {promo.minBaht > 0 ? `ขั้นต่ำ ฿${formatNumber(promo.minBaht)}` : "ไม่มีขั้นต่ำ"}
          {!full && (
            <>
              {" "}
              • <b className="text-champagne">เหลือ {formatNumber(promo.left)}</b> จาก {formatNumber(promo.total)} สิทธิ์
            </>
          )}
          {promo.expiresAt && (
            <span className="block">
              ถึง {endLabel(promo.expiresAt)} น. • เหลือเวลา{" "}
              <b className="text-champagne">
                <Countdown to={promo.expiresAt} fallback="…" />
              </b>
            </span>
          )}
        </p>
      </div>
    </section>
  );
}

/** ป้ายบอกว่าเราใช้โค้ดนี้ไปหรือยัง */
function MyStatus({ promo, full }: { promo: Promo; full: boolean }) {
  const pill = "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold sm:text-sm";
  if (promo.mine.state === "used") {
    const { savedBaht, at, orderId } = promo.mine;
    const text = (
      <>
        <BadgeCheck className="size-4 shrink-0" /> คุณใช้โค้ดนี้แล้ว • ลดไป ฿{formatNumber(savedBaht)} • {thaiDay.format(new Date(at))}
      </>
    );
    return orderId ? (
      <Link href={`/orders/${orderId}`} className={`${pill} bg-white/85 text-ink hover:bg-white`}>
        {text}
      </Link>
    ) : (
      <span className={`${pill} bg-white/85 text-ink`}>{text}</span>
    );
  }
  if (full)
    return (
      <span className={`${pill} bg-danger text-ink`}>
        <TicketX className="size-4" /> สิทธิ์เต็มแล้ว
      </span>
    );
  if (promo.mine.state === "unused")
    return (
      <span className={`${pill} bg-leaf text-ink`}>
        <CircleDashed className="size-4" /> คุณยังไม่ได้ใช้โค้ดนี้
      </span>
    );
  return <span className={`${pill} border border-white/25 bg-black/30 text-fg`}>เข้าสู่ระบบเพื่อดูว่าใช้ไปหรือยัง</span>;
}
