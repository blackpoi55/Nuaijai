"use client";

import { useTransition } from "react";
import { Ban, FlaskConical, Power, PowerOff, Undo2 } from "lucide-react";
import { blockStreamerAction, setStreamModeAction, setTesterAction } from "@/app/actions/stream";

export function BlockToggle({ id, blocked }: { id: number; blocked: boolean }) {
  const [busy, start] = useTransition();
  return (
    <button
      disabled={busy}
      onClick={() => {
        if (!blocked && !confirm("ระงับสตรีมเมอร์คนนี้? ของขวัญจะไม่เข้าเกมอีกจนกว่าจะเปิดคืน")) return;
        start(() => void blockStreamerAction(id, !blocked));
      }}
      className={`btn btn-ghost !px-3 !py-1.5 text-xs ${blocked ? "" : "text-danger"}`}
    >
      {blocked ? <Undo2 className="size-3.5" /> : <Ban className="size-3.5" />}
      {blocked ? "เปิดคืน" : "ระงับ"}
    </button>
  );
}

/** ติด/ปลดธง "ผู้ทดสอบ" — คนที่ติดธงยิงได้ตอนระบบอยู่ในโหมดเฉพาะผู้ทดสอบ */
export function TesterToggle({ id, tester }: { id: number; tester: boolean }) {
  const [busy, start] = useTransition();
  return (
    <button
      disabled={busy}
      onClick={() => start(() => void setTesterAction(id, !tester))}
      title={tester ? "ปลดธงผู้ทดสอบ" : "ตั้งเป็นผู้ทดสอบ"}
      className={`chip transition ${tester ? "border-grape/40 bg-grape/15 text-grape" : "text-dim hover:text-fg"} ${busy ? "opacity-50" : ""}`}
    >
      <FlaskConical className="size-3.5" />
      {tester ? "ผู้ทดสอบ" : "ตั้งผู้ทดสอบ"}
    </button>
  );
}

const MODES = [
  {
    k: "on",
    icon: Power,
    label: "เปิดใช้งาน",
    sub: "ทุกคนที่ผูกบัญชีใช้ได้",
    on: "!border-leaf/50 !bg-leaf/10 text-leaf",
  },
  {
    k: "test",
    icon: FlaskConical,
    label: "เฉพาะผู้ทดสอบ",
    sub: "คนที่ติดธงผู้ทดสอบเท่านั้น",
    on: "!border-grape/50 !bg-grape/10 text-grape",
  },
  {
    k: "off",
    icon: PowerOff,
    label: "ปิดระบบ",
    sub: "ไม่มีใครยิงเข้าเกมได้",
    on: "!border-danger/50 !bg-danger/10 text-danger",
  },
] as const;

/** สวิตช์ใหญ่: เปิดใช้งาน / เฉพาะผู้ทดสอบ / ปิดระบบ */
export function ModeSwitch({ mode }: { mode: string }) {
  const [busy, start] = useTransition();
  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="font-bold">สวิตช์ระบบ</h2>
        <span className="text-xs text-dim">มีผลกับทุกคนทันที — คนที่กำลังไลฟ์อยู่แล้วหมดสิทธิ์จะถูกตัดออกให้เลย</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {MODES.map((m) => {
          const active = mode === m.k;
          return (
            <button
              key={m.k}
              disabled={busy || active}
              onClick={() => {
                if (m.k === "off" && !confirm("ปิดระบบสตรีมเมอร์? ของขวัญจะไม่เข้าเกมเลย และคนที่กำลังไลฟ์จะถูกตัดออก")) return;
                start(() => void setStreamModeAction(m.k));
              }}
              className={`glass flex items-center gap-3 rounded-2xl p-4 text-left transition ${active ? m.on : "text-muted hover:!border-gold/40"} ${busy ? "opacity-60" : ""}`}
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${active ? "bg-white/10" : "bg-white/5"}`}>
                <m.icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-bold">
                  {m.label}
                  {active && <span className="chip !px-1.5 !py-0 text-[10px]">ใช้อยู่</span>}
                </span>
                <span className="block text-xs text-dim">{m.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
