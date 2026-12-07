import { describe, expect, it } from "vitest";
import { alerts, computeMetrics, type Metrics, type PickEvent } from "../../lib/oec";

const t = (min: number) => new Date(Date.UTC(2026, 11, 1, 20, min)).toISOString();
const ev = (session: string, step: number, action: PickEvent["action"], min: number, detail: string | null = null, user = "u1"): PickEvent =>
  ({ user_id: user, session_id: session, step, action, detail, created_at: t(min) });

describe("computeMetrics", () => {
  it("counts first-pick acceptance only when Watch is clicked on the first pick", () => {
    const m = computeMetrics([
      ev("a", 1, "shown", 0), ev("a", 1, "watch", 2, "netflix"), // accepted first pick
      ev("b", 1, "shown", 0), ev("b", 1, "not_this_one", 1, "mood"), ev("b", 2, "shown", 1), ev("b", 2, "watch", 3, "hulu"), // second pick
      ev("c", 1, "shown", 0), // walked away
    ]);
    expect(m.sessions).toBe(3);
    expect(m.firstPickAccepted).toBe(1);
    expect(m.firstPickAcceptance).toBeCloseTo(1 / 3);
    expect(m.anyPickAcceptance).toBeCloseTo(2 / 3);
    expect(m.rejectionsPerSession).toBeCloseTo(1 / 3);
    expect(m.rejectReasons).toEqual({ mood: 1 });
  });

  it("measures time to Watch from the first pick appearing", () => {
    const m = computeMetrics([ev("a", 1, "shown", 0), ev("a", 1, "watch", 2), ev("b", 1, "shown", 10), ev("b", 1, "watch", 14)]);
    expect(m.medianSecondsToWatch).toBe(180); // median of 120 s and 240 s
  });

  it("ignores sessions where no pick was shown, and handles no data", () => {
    expect(computeMetrics([ev("a", 1, "watch", 1)]).sessions).toBe(0);
    const empty = computeMetrics([]);
    expect(empty.firstPickAcceptance).toBeNull();
    expect(empty.medianSecondsToWatch).toBeNull();
  });

  it("counts a return visit 1 to 14 days after a viewer's first session", () => {
    const day = 24 * 60;
    const m = computeMetrics([
      ev("a", 1, "shown", 0, null, "u1"), ev("b", 1, "shown", 3 * day, null, "u1"), // came back after 3 days
      ev("c", 1, "shown", 0, null, "u2"), ev("d", 1, "shown", 30, null, "u2"), // same evening only
    ]);
    expect(m.viewers).toBe(2);
    expect(m.returnedWithin14Days).toBe(1);
  });
});

describe("alerts", () => {
  const week = (sessions: number, acceptance: number): Metrics => ({
    ...computeMetrics([]), sessions, firstPickAcceptance: sessions ? acceptance : null,
  });

  it("flags a sharp drop in first-pick acceptance", () => {
    expect(alerts(week(20, 0.3), week(20, 0.5))).toHaveLength(1);
    expect(alerts(week(20, 0.45), week(20, 0.5))).toHaveLength(0);
  });

  it("flags picks that stop appearing, but ignores weeks too small to trust", () => {
    expect(alerts(week(0, 0), week(15, 0.5))[0]).toMatch(/No picks were shown/);
    expect(alerts(week(4, 0), week(4, 1))).toHaveLength(0);
  });
});
