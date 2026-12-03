// Which reminders are due for one device right now. Plain JS so it can be tested outside Supabase.
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WINDOW_MIN = 20; // the job runs every 5 minutes; a 20-minute window survives a late run

export function validTz(tz) {
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch (_) { return false; }
}

export function localParts(now, tz) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: (+p.hour % 24) * 60 + +p.minute, wd: WD.indexOf(p.weekday) };
}

function mondayOf(date) {
  const [y, m, d] = date.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d); const wd = new Date(t).getUTCDay();
  return t - ((wd + 6) % 7) * 864e5;
}

export function dueList(row, now) {
  const tz = validTz(row.tz) ? row.tz : "UTC";
  const L = localParts(now, tz), sent = row.sent || {}, out = [];
  // Days to check: today, plus yesterday when a late run lands just after midnight
  const days = [{ date: L.date, wd: L.wd, min: L.min }];
  const P = localParts(new Date(now.getTime() - WINDOW_MIN * 60000), tz);
  if (P.date !== L.date) days.push({ date: P.date, wd: P.wd, min: L.min + 1440 });
  for (const r of Array.isArray(row.reminders) ? row.reminders : []) {
    if (!r || !Array.isArray(r.days)) continue;
    const [h, m] = String(r.time || "").split(":").map(Number);
    if (!(h >= 0 && h < 24 && m >= 0 && m < 60)) continue;
    for (const D of days) {
      if (!r.days.includes(D.wd)) continue;
      const late = D.min - (h * 60 + m);
      if (late < 0 || late >= WINDOW_MIN) continue;
      if (sent[r.id] === D.date) continue;
      if (r.kind === "workout" && row.logged_on === D.date) continue;
      if (r.kind === "weigh" && row.weighed_on === D.date) continue;
      const every = Math.max(1, Math.min(8, +r.every || 1));
      if (every > 1 && /^\d{4}-\d{2}-\d{2}$/.test(r.anchor || "")) {
        const weeks = Math.round((mondayOf(D.date) - mondayOf(r.anchor)) / (7 * 864e5));
        if (weeks < 0 || weeks % every) continue;
      }
      const label = r.labels && r.labels[D.wd];
      const url = /^\/(?!\/)/.test(String(r.url || "")) ? String(r.url) : "/";
      const editUrl = /^\/(?!\/)/.test(String(r.editUrl || "")) ? String(r.editUrl) : "";
      out.push({ id: r.id, date: D.date, payload: { title: String(label || r.title || "LiftLog").slice(0, 60), body: String(r.body || "").slice(0, 160), tag: String(r.id).slice(0, 40), url, ...(editUrl ? { edit: String(r.edit || "Edit reminder").slice(0, 30), editUrl } : {}) } });
      break;
    }
  }
  return out;
}
