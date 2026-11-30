import { headers } from "next/headers";
import { listMyCards, myRecentLog } from "@/app/actions/stream";
import { currentStreamer, streamMode } from "@/lib/stream";
import { LinkForm, StreamConsole } from "./client";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "สตรีมเมอร์ TikTok",
  description: "เชื่อมไลฟ์ TikTok กับตัวละครของคุณในเกมเหนื่อยใจ",
};

export default async function StreamerPage() {
  const s = await currentStreamer();
  if (!s) return <LinkForm />;

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;

  const [cards, log, mode] = await Promise.all([listMyCards(), myRecentLog(), streamMode()]);

  return (
    <StreamConsole
      me={{
        robloxId: s.robloxId,
        name: s.name,
        displayName: s.displayName,
        token: s.token,
        live: s.live,
        blocked: s.blocked,
        tester: s.tester,
      }}
      mode={mode}
      origin={origin}
      cards={cards.map((c) => ({
        id: c.id,
        kind: c.kind,
        params: c.params,
        cooldownSec: c.cooldownSec,
        enabled: c.enabled,
        fireCount: c.fireCount,
      }))}
      log={log.map((r) => ({ id: r.id, at: r.createdAt.toISOString(), result: r.result, source: r.source, label: r.label }))}
    />
  );
}
