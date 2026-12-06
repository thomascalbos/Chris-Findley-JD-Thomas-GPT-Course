// The success metrics (PRD Part 2, "Success metrics") computed from pick_events
// (migration 0009). Pure, so it's unit tested (tests/unit/oec.test.ts); the
// report script (scripts/oec-report.mts) loads the events and prints the result.
//
//   First-pick acceptance  sessions with a Watch click on the first pick ÷ sessions where a pick was shown (the OEC)
//   Any-pick acceptance    sessions with a Watch click on any pick ÷ sessions where a pick was shown
//   Time to Watch          from the first pick appearing to the Watch click (median, seconds)
//   Rejections per session and the reasons given
//   Return visits          viewers who started another session 1 to 14 days after their first

export type PickEvent = {
  user_id: string;
  session_id: string;
  step: number;
  action: "shown" | "not_this_one" | "already_watched" | "watch";
  detail: string | null;
  created_at: string;
};

export type Metrics = {
  sessions: number;
  firstPickAccepted: number;
  firstPickAcceptance: number | null; // 0 to 1; null with no sessions
  anyPickAcceptance: number | null;
  medianSecondsToWatch: number | null;
  rejectionsPerSession: number | null;
  rejectReasons: Record<string, number>;
  viewers: number;
  returnedWithin14Days: number;
};

const DAY = 24 * 60 * 60 * 1000;
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export function computeMetrics(events: PickEvent[]): Metrics {
  const bySession = new Map<string, PickEvent[]>();
  for (const e of events) bySession.set(e.session_id, [...(bySession.get(e.session_id) ?? []), e]);

  let sessions = 0, firstPickAccepted = 0, anyAccepted = 0, rejections = 0;
  const secondsToWatch: number[] = [];
  const rejectReasons: Record<string, number> = {};
  const starts = new Map<string, number[]>(); // viewer -> session start times

  for (const evs of bySession.values()) {
    const first = evs.filter((e) => e.action === "shown").sort((a, b) => a.step - b.step)[0];
    if (!first) continue; // no pick was shown, so it doesn't count
    sessions += 1;
    const start = Date.parse(first.created_at);
    starts.set(first.user_id, [...(starts.get(first.user_id) ?? []), start]);

    const watches = evs.filter((e) => e.action === "watch").sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
    if (watches.some((e) => e.step === first.step)) firstPickAccepted += 1;
    if (watches.length) {
      anyAccepted += 1;
      secondsToWatch.push((Date.parse(watches[0].created_at) - start) / 1000);
    }
    for (const e of evs.filter((x) => x.action === "not_this_one")) {
      rejections += 1;
      const reason = e.detail ?? "unknown";
      rejectReasons[reason] = (rejectReasons[reason] ?? 0) + 1;
    }
  }

  let returned = 0;
  for (const times of starts.values()) {
    const [firstStart, ...rest] = [...times].sort((a, b) => a - b);
    if (rest.some((t) => t - firstStart >= DAY && t - firstStart <= 14 * DAY)) returned += 1;
  }

  return {
    sessions,
    firstPickAccepted,
    firstPickAcceptance: sessions ? firstPickAccepted / sessions : null,
    anyPickAcceptance: sessions ? anyAccepted / sessions : null,
    medianSecondsToWatch: median(secondsToWatch),
    rejectionsPerSession: sessions ? rejections / sessions : null,
    rejectReasons,
    viewers: starts.size,
    returnedWithin14Days: returned,
  };
}

// When the report should raise an alarm: picks stopped appearing, or first-pick
// acceptance fell sharply from one week to the next. Small weeks are ignored,
// since a few sessions swing the rate a lot.
export const MIN_SESSIONS = 10;
export const MAX_DROP = 0.15; // 15 percentage points

export function alerts(thisWeek: Metrics, lastWeek: Metrics): string[] {
  const out: string[] = [];
  if (lastWeek.sessions >= MIN_SESSIONS && thisWeek.sessions === 0)
    out.push(`No picks were shown this week, after ${lastWeek.sessions} sessions last week. The pick flow may be broken.`);
  if (
    thisWeek.sessions >= MIN_SESSIONS && lastWeek.sessions >= MIN_SESSIONS &&
    thisWeek.firstPickAcceptance !== null && lastWeek.firstPickAcceptance !== null &&
    lastWeek.firstPickAcceptance - thisWeek.firstPickAcceptance > MAX_DROP
  )
    out.push(
      `First-pick acceptance fell from ${pct(lastWeek.firstPickAcceptance)} to ${pct(thisWeek.firstPickAcceptance)} this week.`,
    );
  return out;
}

export const pct = (x: number | null) => (x === null ? "n/a" : `${Math.round(x * 100)}%`);
