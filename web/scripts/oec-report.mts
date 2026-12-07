// The OEC report: first-pick acceptance and the other success metrics, from
// every viewer's pick events (CM-10, migration 0009). The math is in lib/oec.ts.
// Compares the last 7 days with the 7 before, and raises an alarm if picks stop
// appearing or first-pick acceptance falls sharply.
//
// Run from web/:  node --env-file=.env.local scripts/oec-report.mts [--days N] [--fail-on-alert]
//   --days N          the overall window, in days (default 90)
//   --fail-on-alert   exit with an error if there's an alarm, so the weekly
//                     workflow (.github/workflows/oec-report.yml) opens an issue
//
// Reads with the secret key, because each viewer's events are private to them
// (row-level security). It reads only; it never changes anything.

import { createClient } from "@supabase/supabase-js";
import { alerts, computeMetrics, pct, type Metrics, type PickEvent } from "../lib/oec.ts";

const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error("Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (in web/.env.local, or GitHub secrets).");
  process.exit(1);
}
const args = process.argv.slice(2);
const days = Number(args[args.indexOf("--days") + 1]) || 90;
const failOnAlert = args.includes("--fail-on-alert");

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

// Supabase returns at most 1,000 rows per request.
const events: PickEvent[] = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db
    .from("pick_events")
    .select("user_id, session_id, step, action, detail, created_at")
    .gte("created_at", new Date(now - days * DAY).toISOString())
    .order("id")
    .range(from, from + 999);
  if (error) throw error;
  events.push(...(data as PickEvent[]));
  if (data.length < 1000) break;
}

// A session belongs to the week its first event falls in.
const sessionStart = new Map<string, number>();
for (const e of events) sessionStart.set(e.session_id, Math.min(sessionStart.get(e.session_id) ?? Infinity, Date.parse(e.created_at)));
const inWindow = (from: number, to: number) => events.filter((e) => { const s = sessionStart.get(e.session_id)!; return s >= from && s < to; });

const all = computeMetrics(events);
const thisWeek = computeMetrics(inWindow(now - 7 * DAY, now + 1));
const lastWeek = computeMetrics(inWindow(now - 14 * DAY, now - 7 * DAY));

const secs = (s: number | null) => (s === null ? "n/a" : s < 120 ? `${Math.round(s)} s` : `${(s / 60).toFixed(1)} min`);
const row = (label: string, m: Metrics) =>
  `| ${label} | ${m.sessions} | ${pct(m.firstPickAcceptance)} | ${pct(m.anyPickAcceptance)} | ${secs(m.medianSecondsToWatch)} | ${m.rejectionsPerSession === null ? "n/a" : m.rejectionsPerSession.toFixed(2)} |`;

const lines = [
  "# CineMatch OEC report",
  "",
  `Generated ${new Date(now).toISOString().slice(0, 10)} from ${events.length} pick events.`,
  "",
  "| Window | Sessions with a pick | First-pick acceptance (OEC) | Any-pick acceptance | Median time to Watch | Rejections per session |",
  "| --- | --- | --- | --- | --- | --- |",
  row("Last 7 days", thisWeek),
  row("7 days before", lastWeek),
  row(`Last ${days} days`, all),
  "",
  `**Return visits:** ${all.returnedWithin14Days} of ${all.viewers} viewers started another session 1 to 14 days after their first.`,
  "",
  `**Not this one reasons (last ${days} days):** ${Object.entries(all.rejectReasons).sort((a, b) => b[1] - a[1]).map(([r, n]) => `${r} ${n}`).join(", ") || "none"}`,
  "",
  "Time to Watch is measured from the first pick appearing, not from the first question: the quiz's start isn't recorded yet.",
];
const alarms = alerts(thisWeek, lastWeek);
lines.push("", alarms.length ? `## Alarms\n\n${alarms.map((a) => `- ${a}`).join("\n")}` : "No alarms.");

const report = lines.join("\n");
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFileSync } = await import("node:fs");
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + "\n");
}
if (alarms.length && failOnAlert) process.exit(2);
