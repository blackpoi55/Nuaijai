import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { FX } from "@/data/streamFx";
import { getSettings } from "@/lib/settings";
import { PageTitle, SearchBox, StatTile, Table, likeEscape, thaiDate } from "../ui";
import { BlockToggle, ModeSwitch, TesterToggle } from "./toggle";

export const dynamic = "force-dynamic";

const RESULT_TH: Record<string, [string, string]> = {
  ok: ["เข้าเกมแล้ว", "text-leaf border-leaf/30 bg-leaf/10"],
  cooldown: ["คูลดาวน์", "text-gold border-gold/30 bg-gold/10"],
  rate: ["ยิงถี่เกิน", "text-gold border-gold/30 bg-gold/10"],
  offline: ["ไม่ได้สตรีม", ""],
  disabled: ["ปิดการ์ด", ""],
  blocked: ["ถูกระงับ", "text-danger border-danger/30 bg-danger/10"],
  closed: ["ระบบปิดอยู่", "text-danger border-danger/30 bg-danger/10"],
  notfound: ["ลิงก์ผิด", "text-danger border-danger/30 bg-danger/10"],
  error: ["ส่งไม่สำเร็จ", "text-danger border-danger/30 bg-danger/10"],
};

const fxName = (k: string) => (FX[k] ? `${FX[k].icon} ${FX[k].label}` : k || "—");

export default async function AdminStream({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const db = await getDb();
  const num = Number(q.replace(/\D/g, ""));
  const where = q
    ? or(
        num ? eq(schema.streamers.robloxId, num) : undefined,
        q.trim().length >= 2 ? ilike(schema.streamers.name, `%${likeEscape(q.trim().replace(/^@/, ""))}%`) : undefined,
        q.trim().length >= 2 ? ilike(schema.streamers.displayName, `%${likeEscape(q.trim())}%`) : undefined,
      )
    : undefined;

  const [{ streamMode }, people, log, stats] = await Promise.all([
    getSettings(),
    db.select().from(schema.streamers).where(where).orderBy(desc(schema.streamers.lastSeenAt)).limit(100),
    db
      .select({ l: schema.streamLog, name: schema.streamers.name, display: schema.streamers.displayName, rid: schema.streamers.robloxId })
      .from(schema.streamLog)
      .leftJoin(schema.streamers, eq(schema.streamLog.streamerId, schema.streamers.id))
      .orderBy(desc(schema.streamLog.id))
      .limit(150),
    db
      .select({
        all: sql<number>`count(*)::int`,
        live: sql<number>`count(*) filter (where ${schema.streamers.live})::int`,
        fires: sql<number>`coalesce(sum(${schema.streamers.fireCount}), 0)::int`,
        testers: sql<number>`count(*) filter (where ${schema.streamers.tester})::int`,
      })
      .from(schema.streamers),
  ]);
  const st = stats[0] ?? { all: 0, live: 0, fires: 0, testers: 0 };

  return (
    <div>
      <PageTitle
        title="สตรีมเมอร์ TikTok"
        sub="ใครผูกบัญชีไว้ สตรีมตอนไหน และของขวัญยิงเข้าเกมกี่ครั้ง — ระบบนี้ไม่แจกของหรือเงินในเกม"
        right={<SearchBox placeholder="ค้นหา ชื่อ / Roblox ID" defaultValue={q} />}
      />

      <ModeSwitch mode={streamMode} />

      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <StatTile label="สตรีมเมอร์ทั้งหมด" value={st.all.toLocaleString("th-TH")} />
        <StatTile label="กำลังสตรีมอยู่" value={st.live.toLocaleString("th-TH")} hint="กด “เริ่มสตรีม” ค้างไว้" />
        <StatTile label="ผู้ทดสอบ" value={st.testers.toLocaleString("th-TH")} hint="ยิงได้ตอนโหมดเฉพาะผู้ทดสอบ" />
        <StatTile label="เอฟเฟกต์ที่ยิงไปแล้ว" value={st.fires.toLocaleString("th-TH")} hint="นับรวมทุกคน" />
      </div>

      <h2 className="mb-3 font-bold">คนที่ผูกบัญชีไว้</h2>
      <Table head={["ผู้เล่น", "สถานะ", "ผู้ทดสอบ", "ยิงไปแล้ว", "ผูกเมื่อ", "เห็นล่าสุด", ""]} empty={people.length === 0}>
        {people.map((s) => (
          <tr key={s.id}>
            <td>
              <a href={`https://www.roblox.com/users/${s.robloxId}/profile`} target="_blank" rel="noreferrer" className="hover:underline">
                <span className="font-semibold text-fg">{s.displayName ?? "ไม่ทราบชื่อ"}</span>
                {s.name && <span className="text-muted"> @{s.name}</span>}
                <div className="text-xs text-dim">ID {s.robloxId}</div>
              </a>
            </td>
            <td>
              {s.blocked ? (
                <span className="chip border-danger/30 bg-danger/10 text-danger">ถูกระงับ</span>
              ) : s.live ? (
                <span className="chip border-rose/30 bg-rose/10 text-rose">● กำลังสตรีม</span>
              ) : (
                <span className="chip text-muted">ออฟไลน์</span>
              )}
            </td>
            <td>
              <TesterToggle id={s.id} tester={s.tester} />
            </td>
            <td className="tabular-nums">{s.fireCount.toLocaleString("th-TH")}</td>
            <td className="text-xs text-muted">{thaiDate.format(s.createdAt)}</td>
            <td className="text-xs text-muted">{thaiDate.format(s.lastSeenAt)}</td>
            <td>
              <BlockToggle id={s.id} blocked={s.blocked} />
            </td>
          </tr>
        ))}
      </Table>

      <h2 className="mb-3 mt-8 font-bold">ประวัติล่าสุด</h2>
      <Table head={["เวลา", "ผู้เล่น", "เอฟเฟกต์", "ที่มา", "ผล"]} empty={log.length === 0}>
        {log.map(({ l, name, display, rid }) => {
          const [label, cls] = RESULT_TH[l.result] ?? [l.result, ""];
          return (
            <tr key={l.id}>
              <td className="text-xs text-muted">{thaiDate.format(l.createdAt)}</td>
              <td className="text-xs">
                <span className="font-semibold text-fg">{display ?? "—"}</span>
                {name && <span className="text-muted"> @{name}</span>}
                {rid && <div className="text-dim">ID {rid}</div>}
              </td>
              <td className="max-w-[220px] truncate">{l.kind ? fxName(l.kind) : l.note || "—"}</td>
              <td className="text-xs text-muted">{l.source === "hook" ? "TikFinity" : l.source === "test" ? "ลองเล่น" : "สตรีม"}</td>
              <td>
                <span className={`chip ${cls}`}>{label}</span>
                {l.note && l.source !== "live" && <div className="mt-0.5 text-xs text-dim">{l.note}</div>}
              </td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}
