"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import {
  Check,
  Copy,
  FlaskConical,
  Link2,
  LogOut,
  Play,
  Plus,
  Power,
  PowerOff,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import {
  addCardAction,
  deleteCardAction,
  linkAction,
  logoutStreamAction,
  rotateTokenAction,
  saveCardAction,
  setLiveAction,
  testCardAction,
} from "@/app/actions/stream";
import { FX, FX_GROUPS, fxOpen, visibleFields } from "@/data/streamFx";
import type { FxField } from "@/data/streamFx";

type Params = Record<string, string | number>;
type Card = { id: number; kind: string; params: Params; cooldownSec: number; enabled: boolean; fireCount: number };
type LogRow = { id: number; at: string; result: string; source: string; label: string };
type Me = { robloxId: number; name: string | null; displayName: string | null; token: string; live: boolean; blocked: boolean; tester: boolean };
type Mode = "on" | "test" | "off";

const RESULT: Record<string, [string, string]> = {
  ok: ["เข้าเกม", "text-leaf"],
  cooldown: ["คูลดาวน์", "text-gold"],
  rate: ["ถี่เกิน", "text-gold"],
  offline: ["ไม่ได้สตรีม", "text-dim"],
  disabled: ["ปิดอยู่", "text-dim"],
  blocked: ["ถูกระงับ", "text-danger"],
  closed: ["ระบบปิด", "text-danger"],
  notfound: ["ลิงก์ผิด", "text-danger"],
  error: ["ไม่สำเร็จ", "text-danger"],
};

const timeFmt = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Bangkok" });

// ───────────────────────────── หน้ากรอกรหัส ─────────────────────────────

export function LinkForm() {
  const [state, action, pending] = useActionState(linkAction, undefined);
  return (
    <div className="mx-auto grid min-h-[75dvh] max-w-md place-content-center px-4 py-12">
      <div className="text-center">
        <div className="mx-auto grid size-20 place-items-center rounded-[28px] bg-gradient-to-br from-rose to-grape text-4xl shadow-2xl shadow-rose/25">
          🎀
        </div>
        <h1 className="mt-6 text-3xl font-extrabold">สตรีมเมอร์ TikTok</h1>
        <p className="mt-2 text-sm text-muted">ให้คนดูส่งของขวัญแล้วแกล้งตัวละครคุณในเกม</p>
      </div>

      <form action={action} className="glass mt-8 space-y-3 rounded-3xl p-6">
        <input
          name="code"
          inputMode="numeric"
          autoComplete="off"
          maxLength={7}
          placeholder="000000"
          aria-label="รหัส 6 หลักจากในเกม"
          className="input text-center font-mono text-4xl tracking-[0.35em]"
        />
        {state?.error && <p className="text-center text-sm text-danger">{state.error}</p>}
        <button disabled={pending} className="btn btn-primary w-full">
          <Link2 className="size-4" /> {pending ? "กำลังเชื่อม…" : "เชื่อมบัญชี"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm text-muted">
        รหัสอยู่ในเกม → โทรศัพท์ → แอป <b className="text-fg">🎀 สตรีมเมอร์</b>
      </p>
    </div>
  );
}

// ───────────────────────────── คอนโซล ─────────────────────────────

export function StreamConsole({ me, origin, cards, log, mode }: { me: Me; origin: string; cards: Card[]; log: LogRow[]; mode: Mode }) {
  const [picking, setPicking] = useState(false);
  const [guide, setGuide] = useState(false);
  const [busy, start] = useTransition();
  const [note, setNote] = useState("");

  // สวิตช์ของแอดมิน: ปิดระบบ = ไม่มีใครยิงได้ • เฉพาะผู้ทดสอบ = ต้องติดธงผู้ทดสอบ
  const allowed = mode === "on" || (mode === "test" && me.tester);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-28">
      {/* หัว */}
      <div className="flex items-center gap-3">
        <div className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-rose to-grape text-xl">🎀</div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{me.displayName ?? "ผู้เล่น"}</p>
          <p className="truncate text-xs text-dim">{me.name ? `@${me.name}` : `ID ${me.robloxId}`}</p>
        </div>
        <button onClick={() => start(() => void logoutStreamAction())} className="btn btn-ghost !p-2.5" aria-label="ออกจากระบบ">
          <LogOut className="size-4" />
        </button>
      </div>

      {me.blocked && <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">บัญชีนี้ถูกระงับชั่วคราว</p>}

      {mode === "off" && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          <PowerOff className="size-4 shrink-0" />
          <span>
            <b>ระบบปิดใช้งานอยู่</b> — แอดมินปิดไว้ชั่วคราว ตั้งการ์ดรอได้แต่ยังยิงเข้าเกมไม่ได้
          </span>
        </div>
      )}
      {mode === "test" && !me.tester && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-gold/30 bg-gold/10 px-4 py-3 text-sm text-gold">
          <FlaskConical className="size-4 shrink-0" />
          <span>
            <b>ช่วงทดสอบระบบ</b> — เปิดให้เฉพาะผู้ทดสอบ ขอสิทธิ์จากแอดมินก่อนนะ
          </span>
        </div>
      )}
      {mode === "test" && me.tester && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-grape/30 bg-grape/10 px-4 py-3 text-sm text-grape">
          <FlaskConical className="size-4 shrink-0" />
          <span>
            <b>ช่วงทดสอบระบบ</b> — คุณเป็นผู้ทดสอบ ใช้ได้ตามปกติ
          </span>
        </div>
      )}
      {note && <p className="mt-4 rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{note}</p>}

      {/* ปุ่มสตรีม */}
      <button
        disabled={busy || (!allowed && !me.live)}
        onClick={() =>
          start(async () => {
            const r = await setLiveAction(!me.live);
            setNote(r.ok ? "" : (r.message ?? ""));
          })
        }
        className={`glass mt-5 flex w-full items-center gap-4 rounded-3xl p-5 text-left transition disabled:opacity-60 ${me.live ? "!border-rose/40" : "hover:!border-gold/40"}`}
      >
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-2xl ${me.live ? "bg-rose text-white" : "bg-white/5 text-muted"}`}
        >
          <Power className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 font-bold">
            {me.live && <span className="inline-block size-2 animate-pulse rounded-full bg-rose" />}
            {me.live ? "กำลังสตรีม" : "ยังไม่เริ่ม"}
          </span>
          <span className="block text-sm text-muted">
            {me.live ? "แตะเพื่อจบสตรีม" : allowed ? "แตะเพื่อเริ่ม — ของขวัญถึงจะเข้าเกม" : "ยังเริ่มไม่ได้ตอนนี้"}
          </span>
        </span>
      </button>

      {/* การ์ด */}
      <div className="mt-8 flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold">การ์ดเอฟเฟกต์</h2>
        <div className="flex gap-2">
          <button onClick={() => setGuide(true)} className="btn btn-ghost !px-3 !py-2 text-sm">
            วิธีตั้ง
          </button>
          <button onClick={() => setPicking(true)} className="btn btn-primary !px-4 !py-2 text-sm">
            <Plus className="size-4" /> เพิ่ม
          </button>
        </div>
      </div>

      {cards.length === 0 ? (
        <button onClick={() => setPicking(true)} className="glass mt-4 w-full rounded-3xl p-12 text-center transition hover:!border-gold/40">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-white/5 text-2xl">✨</div>
          <p className="mt-4 font-bold">เลือกเอฟเฟกต์แรกของคุณ</p>
          <p className="mt-1 text-sm text-muted">การ์ด 1 ใบ = ลิงก์ 1 เส้นไปวางใน TikFinity</p>
        </button>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {cards.map((c) => (
            <CardTile key={c.id} card={c} me={me} origin={origin} />
          ))}
        </div>
      )}

      {/* ล่าสุด */}
      {log.length > 0 && (
        <>
          <div className="mt-10 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">ล่าสุด</h2>
            <button
              onClick={() => {
                if (confirm("เปลี่ยนลิงก์ใหม่ทั้งหมด? ต้องไปวางใหม่ใน TikFinity ทุกอัน")) start(() => void rotateTokenAction());
              }}
              className="btn btn-ghost !px-3 !py-1.5 text-xs"
            >
              <RefreshCw className="size-3.5" /> เปลี่ยนลิงก์
            </button>
          </div>
          <div className="glass mt-3 divide-y divide-line rounded-3xl">
            {log.slice(0, 12).map((r) => {
              const [label, cls] = RESULT[r.result] ?? [r.result, ""];
              return (
                <div key={r.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <span className="w-11 shrink-0 font-mono text-xs text-dim">{timeFmt.format(new Date(r.at))}</span>
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  <span className={`shrink-0 text-xs ${cls}`}>{label}</span>
                </div>
              );
            })}
          </div>
        </>
      )}

      {picking && <Picker onClose={() => setPicking(false)} />}
      {guide && <Guide onClose={() => setGuide(false)} />}
    </div>
  );
}

// ───────────────────────────── การ์ด 1 ใบ ─────────────────────────────

function CardTile({ card, me, origin }: { card: Card; me: Me; origin: string }) {
  const spec = FX[card.kind];
  const [open, setOpen] = useState(false);
  const [params, setParams] = useState<Params>(card.params ?? {});
  const [cool, setCool] = useState(card.cooldownSec);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const url = `${origin}/api/stream/hook/${me.robloxId}/${me.token}/${card.id}`;
  if (!spec) return null;

  return (
    <div className={`glass rounded-3xl p-4 transition ${card.enabled ? "" : "opacity-50"}`}>
      <div className="flex items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/5 text-2xl">{spec.icon}</div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{spec.label}</p>
          <p className="text-xs text-dim">
            {cool} วิ · ยิงแล้ว {card.fireCount}
          </p>
        </div>
        <label className="relative inline-flex cursor-pointer items-center" aria-label="เปิดการ์ด">
          <input
            type="checkbox"
            checked={card.enabled}
            onChange={(e) => start(() => void saveCardAction(card.id, { enabled: e.target.checked }))}
            className="peer sr-only"
          />
          <span className="h-6 w-11 rounded-full bg-white/10 transition peer-checked:bg-gold/70" />
          <span className="pointer-events-none absolute left-0.5 size-5 rounded-full bg-white transition peer-checked:translate-x-5" />
        </label>
      </div>

      <div className="mt-3 flex gap-2">
        <CopyBtn text={url} />
        <button
          disabled={busy}
          onClick={() =>
            start(async () => {
              const r = await testCardAction(card.id);
              const [label] = RESULT[r.result] ?? [r.result];
              setNote(r.result === "ok" ? "ส่งเข้าเกมแล้ว" : label);
              setTimeout(() => setNote(null), 3500);
            })
          }
          className="btn btn-ghost !px-3 !py-2 text-sm"
          aria-label="ลองเล่น"
        >
          <Play className="size-4" />
        </button>
        <button onClick={() => setOpen(!open)} className="btn btn-ghost !px-3 !py-2 text-sm" aria-label="ตั้งค่า">
          <Settings2 className="size-4" />
        </button>
        <button
          onClick={() => {
            if (confirm(`ลบ “${spec.label}”?`)) start(() => void deleteCardAction(card.id));
          }}
          className="btn btn-ghost ml-auto !px-3 !py-2 text-sm text-danger"
          aria-label="ลบ"
        >
          <Trash2 className="size-4" />
        </button>
      </div>

      {note && <p className="mt-2 text-center text-xs text-gold">{note}</p>}

      {open && (
        <div className="mt-4 space-y-4 border-t border-line pt-4">
          {visibleFields(card.kind, params).map((f) => (
            <Field key={f.key} f={f} value={params[f.key]} onChange={(v) => setParams({ ...params, [f.key]: v })} />
          ))}
          <Field
            f={{ key: "cool", type: "range", label: "คูลดาวน์", unit: "วิ", min: 1, max: 120, def: 5 }}
            value={cool}
            onChange={(v) => setCool(Number(v))}
          />
          {!spec.safe && <p className="text-xs text-gold">อยู่ในดวล / แรงค์ / เหว → ดองไว้ก่อน เด้งตอนออกมา</p>}
          <button
            disabled={busy}
            onClick={() =>
              start(async () => {
                await saveCardAction(card.id, { params, cooldownSec: cool });
                setOpen(false);
              })
            }
            className="btn btn-primary w-full !py-2.5 text-sm"
          >
            <Check className="size-4" /> บันทึก
          </button>
        </div>
      )}
    </div>
  );
}

function Field({ f, value, onChange }: { f: FxField; value: string | number | undefined; onChange: (v: string | number) => void }) {
  if (f.type === "choice") {
    return (
      <div>
        <p className="mb-2 text-xs font-semibold text-muted">{f.label}</p>
        <div className="flex flex-wrap gap-1.5">
          {f.options.map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => onChange(val)}
              className={`rounded-xl border px-3 py-1.5 text-sm transition ${
                String(value ?? f.def) === val ? "border-gold/50 bg-gold/15 text-champagne" : "border-line text-muted hover:text-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (f.type === "text") {
    return (
      <div>
        <p className="mb-2 text-xs font-semibold text-muted">{f.label}</p>
        <input value={String(value ?? f.def)} maxLength={f.max} onChange={(e) => onChange(e.target.value)} className="input !py-2.5 text-sm" />
      </div>
    );
  }
  const v = Number(value ?? f.def);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <p className="text-xs font-semibold text-muted">{f.label}</p>
        <p className="font-mono text-sm text-champagne">
          {v} {f.unit}
        </p>
      </div>
      <input
        type="range"
        min={f.min}
        max={f.max}
        value={v}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--color-gold)]"
      />
    </div>
  );
}

// ───────────────────────────── เลือกเอฟเฟกต์ ─────────────────────────────

function Picker({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [busy, start] = useTransition();
  const kinds = useMemo(() => Object.keys(FX).filter(fxOpen), []);
  const s = q.trim().toLowerCase();
  const hit = (k: string) => !s || FX[k].label.toLowerCase().includes(s) || FX[k].hint.toLowerCase().includes(s);

  return (
    <Sheet title="เลือกเอฟเฟกต์" onClose={onClose}>
      <div className="relative mb-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-dim" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา…" className="input !py-2.5 !pl-11 text-sm" />
      </div>
      <div className="space-y-8">
        {FX_GROUPS.map((g) => {
          const items = kinds.filter((k) => FX[k].group === g.id && hit(k));
          if (!items.length) return null;
          return (
            <div key={g.id}>
              <p className="mb-3 font-bold">{g.label}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {items.map((k) => (
                  <button
                    key={k}
                    disabled={busy}
                    title={FX[k].hint}
                    onClick={() =>
                      start(async () => {
                        await addCardAction(k);
                        onClose();
                      })
                    }
                    className="glass flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-center transition hover:!border-gold/40"
                  >
                    <span className="text-3xl">{FX[k].icon}</span>
                    <span className="text-xs font-semibold leading-tight">{FX[k].label}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}

// ───────────────────────────── วิธีตั้ง ─────────────────────────────

const STEPS: [string, string, string][] = [
  ["1", "เพิ่มการ์ด", "เลือกเอฟเฟกต์ที่อยากโดน แล้วกดคัดลอกลิงก์"],
  ["2", "TikFinity → การกระทำ", "สร้างแบบ Trigger WebHook แล้ววางลิงก์"],
  ["3", "ผูกกับของขวัญ", "เลือกของขวัญ ไลก์ คอมเมนต์ หรือฟอลโลว์"],
  ["4", "กดเริ่มสตรีม", "แล้วเข้าเกมรอโดนแกล้งได้เลย"],
];

function Guide({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="วิธีตั้ง TikFinity" onClose={onClose}>
      <ol className="space-y-3">
        {STEPS.map(([n, head, sub]) => (
          <li key={n} className="glass flex items-start gap-4 rounded-2xl p-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gold/15 font-bold text-gold">{n}</span>
            <span>
              <span className="block font-bold">{head}</span>
              <span className="block text-sm text-muted">{sub}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-6 rounded-2xl border border-gold/25 bg-gold/5 p-4 text-sm text-muted">
        ลิงก์คือกุญแจ — <b className="text-fg">อย่าโชว์จอตอนตั้งค่า</b> ถ้าหลุดให้กด “เปลี่ยนลิงก์”
      </p>
    </Sheet>
  );
}

// ───────────────────────────── ชิ้นส่วนร่วม ─────────────────────────────

function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass scrollbar-thin max-h-[88dvh] w-full max-w-3xl animate-pop overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">{title}</h2>
          <button onClick={onClose} className="btn btn-ghost !p-2" aria-label="ปิด">
            <X className="size-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      }}
      className={`btn flex-1 !py-2 text-sm ${done ? "btn-ghost !text-leaf" : "btn-ghost"}`}
    >
      {done ? <Check className="size-4" /> : <Copy className="size-4" />}
      {done ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
    </button>
  );
}
