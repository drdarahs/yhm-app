// YHM Coach web push service (Supabase Edge Function "yhm-push").
// The web app sends its reminder list here; a pg_cron job calls "tick" every minute to send the ones that are due.
// Keys live in the private table yhm_push_config (row level security on, no policies: only this function reads it).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "content-type": "application/json" } });

let CFG: Record<string, string> | null = null;
async function cfg() {
  if (CFG) return CFG;
  const { data, error } = await db.from("yhm_push_config").select("k,v");
  if (error) throw error;
  CFG = Object.fromEntries((data || []).map((r) => [r.k, r.v]));
  webpush.setVapidDetails(CFG.vapid_subject, CFG.vapid_public, CFG.vapid_private);
  return CFG;
}
const clip = (s: unknown, n: number) => String(s ?? "").slice(0, n);
const okEndpoint = (e: string) => /^https:\/\/[a-z0-9.-]+(:\d+)?\//i.test(e) && e.length < 1000;

async function upsertSub(sub: any, ua: string) {
  const endpoint = String(sub?.endpoint || ""), p256dh = String(sub?.keys?.p256dh || ""), auth = String(sub?.keys?.auth || "");
  if (!okEndpoint(endpoint) || !p256dh || !auth) throw new Error("bad subscription");
  const { data, error } = await db.from("yhm_push_subs")
    .upsert({ endpoint, p256dh, auth, ua: clip(ua, 200), updated_at: new Date().toISOString(), fails: 0 }, { onConflict: "endpoint" })
    .select("id,endpoint,p256dh,auth,last_test").single();
  if (error) throw error;
  return data;
}

async function send(s: { id: string; endpoint: string; p256dh: string; auth: string }, msg: { title: string; body?: string; tag?: string | null }) {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify({ title: msg.title, body: msg.body || "", tag: msg.tag || undefined }), { TTL: 3 * 3600, urgency: "high" });
    return true;
  } catch (e: any) {
    const code = e?.statusCode || 0;
    if (code === 404 || code === 410) await db.from("yhm_push_subs").delete().eq("id", s.id); // unsubscribed or app removed
    console.log("push failed", code, String(e?.body || e?.message || e).slice(0, 200));
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  let b: any;
  try { b = await req.json(); } catch { return json({ error: "bad json" }, 400); }
  try {
    const C = await cfg();
    const ua = req.headers.get("user-agent") || "";
    switch (b.action) {
      case "key": return json({ key: C.vapid_public });

      case "sync": { // replace this phone's upcoming reminders
        const s = await upsertSub(b.sub, ua);
        const now = Date.now(), min = now - 5 * 60e3, max = now + 35 * 864e5;
        const items = (Array.isArray(b.items) ? b.items : []).slice(0, 500)
          .map((x: any) => ({ t: Date.parse(x.at), x }))
          .filter((o: any) => o.t > min && o.t < max)
          .map(({ t, x }: any) => ({ sub_id: s.id, tag: clip(x.tag ?? x.id, 40), title: clip(x.title, 120) || "YHM Coach", body: clip(x.body, 300), send_at: new Date(t).toISOString() }));
        await db.from("yhm_push_queue").delete().eq("sub_id", s.id).is("sent_at", null);
        for (let i = 0; i < items.length; i += 250) { const { error } = await db.from("yhm_push_queue").insert(items.slice(i, i + 250)); if (error) throw error; }
        return json({ ok: true, count: items.length });
      }

      case "test": {
        const s = await upsertSub(b.sub, ua);
        if (s.last_test && Date.now() - Date.parse(s.last_test) < 20e3) return json({ ok: true, throttled: true });
        await db.from("yhm_push_subs").update({ last_test: new Date().toISOString() }).eq("id", s.id);
        const ok = await send(s, { title: "YHM Coach notifications are on ✅", body: "You'll get your workout, water and tomorrow-plan reminders like this.", tag: "test" });
        return json({ ok });
      }

      case "off": {
        const endpoint = String(b.endpoint || "");
        if (endpoint) await db.from("yhm_push_subs").delete().eq("endpoint", endpoint);
        return json({ ok: true });
      }

      case "tick": { // called by pg_cron every minute
        if (!b.key || b.key !== C.cron_key) return json({ error: "forbidden" }, 403);
        const now = new Date(), stale = new Date(now.getTime() - 2 * 3600e3);
        await db.from("yhm_push_queue").delete().is("sent_at", null).lt("send_at", stale.toISOString()); // too late to be useful
        await db.from("yhm_push_queue").delete().lt("sent_at", new Date(now.getTime() - 2 * 864e5).toISOString());
        const { data: due, error } = await db.from("yhm_push_queue")
          .select("id,tag,title,body,sub:yhm_push_subs(id,endpoint,p256dh,auth)")
          .is("sent_at", null).lte("send_at", now.toISOString()).order("send_at").limit(400);
        if (error) throw error;
        if (!due?.length) return json({ ok: true, sent: 0 });
        await db.from("yhm_push_queue").update({ sent_at: now.toISOString() }).in("id", due.map((d: any) => d.id));
        let sent = 0;
        for (let i = 0; i < due.length; i += 20) {
          const r = await Promise.all(due.slice(i, i + 20).filter((d: any) => d.sub).map((d: any) => send(d.sub, d)));
          sent += r.filter(Boolean).length;
        }
        return json({ ok: true, sent, due: due.length });
      }
    }
    return json({ error: "unknown action" }, 400);
  } catch (e: any) {
    console.log("error", e?.message || e);
    return json({ error: String(e?.message || e).slice(0, 200) }, 500);
  }
});
