// Unit tests (CM-12): turning saved pick events into History's list.
import { describe, expect, it } from "vitest";
import { eventLabel, groupPicks, type HistoryMovie, type SavedEvent } from "@/app/history";

const movie = (id: string): HistoryMovie => ({ id, title: id, year: 2020, poster: null, score: 4 });
const ev = (id: string, action: SavedEvent["action"], at: string, detail: string | null = null): SavedEvent => ({ action, detail, at, movie: movie(id) });

describe("groupPicks", () => {
  it("scenario 1: two picks from yesterday appear newest first, each with what the viewer did", () => {
    const events = [
      ev("dune", "shown", "2026-12-03T20:00:00Z"),
      ev("dune", "not_this_one", "2026-12-03T20:01:00Z", "seen"),
      ev("arrival", "shown", "2026-12-03T20:01:05Z"),
      ev("arrival", "watch", "2026-12-03T20:02:00Z", "netflix"),
    ];
    const picks = groupPicks([...events].reverse()); // the database returns newest first
    expect(picks.map((p) => p.movie.id)).toEqual(["arrival", "dune"]);
    expect(picks[0].events.map(eventLabel)).toEqual(["Recommended", "Watch clicked: Netflix"]);
    expect(picks[1].events.map(eventLabel)).toEqual(["Recommended", "Not this one: seen it"]);
  });

  it("a movie shown again later moves back to the top, keeping all its events", () => {
    const picks = groupPicks([
      ev("a", "shown", "2026-12-01T20:00:00Z"),
      ev("b", "shown", "2026-12-02T20:00:00Z"),
      ev("a", "shown", "2026-12-03T20:00:00Z"),
    ]);
    expect(picks.map((p) => p.movie.id)).toEqual(["a", "b"]);
    expect(picks[0].events).toHaveLength(2);
    expect(picks[0].last).toBe("2026-12-03T20:00:00Z");
  });

  it("scenario 4: no events means no picks", () => {
    expect(groupPicks([])).toEqual([]);
  });
});

describe("eventLabel", () => {
  it("names every Not this one reason, and Already watched with or without a like", () => {
    expect(eventLabel({ action: "not_this_one", detail: "mood" })).toBe("Not this one: wrong mood");
    expect(eventLabel({ action: "not_this_one", detail: "genre" })).toBe("Not this one: dislike the genre");
    expect(eventLabel({ action: "not_this_one", detail: null })).toBe("Not this one");
    expect(eventLabel({ action: "already_watched", detail: "liked" })).toBe("Already watched, liked it");
    expect(eventLabel({ action: "already_watched", detail: "disliked" })).toBe("Already watched, didn't like it");
    expect(eventLabel({ action: "already_watched", detail: null })).toBe("Already watched");
  });

  it("falls back to a plain label for an unknown service", () => {
    expect(eventLabel({ action: "watch", detail: "max" })).toBe("Watch clicked");
  });
});
