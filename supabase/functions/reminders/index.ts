// LiftLog reminder server. Runs every 5 minutes (see supabase/reminders.sql) and sends the reminders
// that are due, in each person's own time zone. It also answers two calls from the app:
//   {"init": true}            make the notification keys the first time (kept in push_config, never shown)
//   {"test": "<endpoint>"}    send a test notification to one device
// The keys are created and stored here, so no secret ever has to be copied by hand.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
import { dueList } from "./due.js";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

let ready = false;
async function keys() {
  if (ready) return;
  let { data } = await sb.from("push_config").select("public_key,private_key").eq("id", 1).maybeSingle();
  if (!data?.public_key) {
    const k = webpush.generateVAPIDKeys();
    await sb.from("push_config").upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: "id", ignoreDuplicates: true });
    ({ data } = await sb.from("push_config").select("public_key,private_key").eq("id", 1).single());
  }
  webpush.setVapidDetails(Deno.env.get("REMINDER_SUBJECT") || "https://liftlog-snowy-pi.vercel.app", data!.public_key, data!.private_key);
  ready = true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch (_) { /* scheduled call with no body */ }
  try { await keys(); } catch (e) { return json({ error: "keys: " + String(e) }, 500); }
  if (body.init) return json({ ok: true });

  if (typeof body.test === "string") {
    const { data: row } = await sb.from("push_subs").select("sub").eq("endpoint", body.test).maybeSingle();
    if (!row) return json({ error: "This device isn't registered yet" }, 404);
    try {
      await webpush.sendNotification(row.sub, JSON.stringify({ title: "LiftLog", body: String(body.body || "Reminders are working.").slice(0, 140), tag: "test", url: "/" }), { TTL: 600 });
      return json({ ok: true });
    } catch (e) { return json({ error: String((e as { statusCode?: number }).statusCode || e) }, 502); }
  }

  const now = new Date(); let sent = 0, removed = 0;
  for (let from = 0; ; from += 500) {
    const { data: rows, error } = await sb.from("push_subs").select("endpoint,sub,tz,reminders,sent,logged_on,weighed_on").range(from, from + 499);
    if (error) return json({ error: error.message }, 500);
    if (!rows?.length) break;
    for (const row of rows) {
      const due = dueList(row, now);
      if (!due.length) continue;
      const done = { ...(row.sent || {}) }; let gone = false;
      for (const d of due) {
        try { await webpush.sendNotification(row.sub, JSON.stringify(d.payload), { TTL: 3600 }); sent++; }
        catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) { gone = true; break; } }
        done[d.id] = d.date; // mark even on a failed send, so one bad device never gets spammed
      }
      if (gone) { await sb.from("push_subs").delete().eq("endpoint", row.endpoint); removed++; }
      else await sb.from("push_subs").update({ sent: done }).eq("endpoint", row.endpoint);
    }
    if (rows.length < 500) break;
  }
  return json({ ok: true, sent, removed });
});
