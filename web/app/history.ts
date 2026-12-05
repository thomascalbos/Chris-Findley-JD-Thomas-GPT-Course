// CM-12: History and ratings, read and written from the browser.
//   groupPicks / eventLabel  turn saved pick events into History's list (pure, unit tested)
//   loadHistory              past picks (pick_events, CM-10) and the Watched list (watched)
//   loadWatchedRow           one movie's watched row, for "I've watched this" on its details
//   markWatched / rateMovie / unwatch   change the Watched list
//
// Only quiz picks are saved, so History shows those, not Random picks (CM-11).

import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { serviceById, type Movie, type ServiceId } from "./movies";
import type { PickEvent } from "./picks";

export type HistoryMovie = Pick<Movie, "id" | "title" | "year" | "poster" | "score">;

export type SavedEvent = { action: PickEvent["action"]; detail: string | null; at: string; movie: HistoryMovie };
export type PastPick = { movie: HistoryMovie; last: string; events: SavedEvent[] };

export type WatchedSource = "pick" | "search" | "history";
export type WatchedEntry = { movie: HistoryMovie; liked: boolean | null; rating: number | null; source: WatchedSource; at: string };

export const REJECT_REASONS = [
  { id: "seen", label: "Seen it" },
  { id: "mood", label: "Wrong mood" },
  { id: "genre", label: "Dislike the genre" },
  { id: "intense", label: "Too intense" },
  { id: "other", label: "Something else" },
] as const;

// What the viewer did, in History's words.
export function eventLabel(e: Pick<SavedEvent, "action" | "detail">): string {
  switch (e.action) {
    case "shown":
      return "Recommended";
    case "not_this_one": {
      const reason = REJECT_REASONS.find((r) => r.id === e.detail)?.label;
      return reason ? `Not this one: ${reason.toLowerCase()}` : "Not this one";
    }
    case "already_watched":
      return e.detail === "liked" ? "Already watched, liked it" : e.detail === "disliked" ? "Already watched, didn't like it" : "Already watched";
    case "watch": {
      const service = e.detail ? serviceById(e.detail as ServiceId)?.name : undefined;
      return service ? `Watch clicked: ${service}` : "Watch clicked";
    }
  }
}

// One entry per movie, the most recently active first. Within a movie, events
// read in the order they happened (Recommended, then what the viewer did).
export function groupPicks(events: SavedEvent[]): PastPick[] {
  const byMovie = new Map<string, PastPick>();
  for (const e of [...events].sort((a, b) => a.at.localeCompare(b.at))) {
    const p = byMovie.get(e.movie.id) ?? { movie: e.movie, last: e.at, events: [] };
    p.events.push(e);
    p.last = e.at;
    byMovie.set(e.movie.id, p);
  }
  return [...byMovie.values()].sort((a, b) => b.last.localeCompare(a.last));
}

// ---------- Supabase ----------

const MOVIE = "movies (id, title, year, poster, score)";
// How many recent pick events History reads: plenty for weeks of evenings.
export const HISTORY_LIMIT = 500;

type MovieRow = { id: string; title: string; year: number; poster: string | null; score: number | string | null };
const toMovie = (m: MovieRow): HistoryMovie => ({ ...m, score: m.score === null ? null : Number(m.score) });

export async function loadHistory(): Promise<{ picks: PastPick[]; watched: WatchedEntry[] }> {
  const db = getSupabaseBrowser();
  const [events, watched] = await Promise.all([
    db.from("pick_events").select(`action, detail, created_at, ${MOVIE}`).order("created_at", { ascending: false }).limit(HISTORY_LIMIT),
    db.from("watched").select(`liked, rating, source, watched_at, ${MOVIE}`).order("watched_at", { ascending: false }),
  ]);
  if (events.error) throw events.error;
  if (watched.error) throw watched.error;
  type EventRow = { action: SavedEvent["action"]; detail: string | null; created_at: string; movies: MovieRow };
  type WatchedRow = { liked: boolean | null; rating: number | null; source: WatchedSource; watched_at: string; movies: MovieRow };
  return {
    picks: groupPicks((events.data as unknown as EventRow[]).map((r) => ({ action: r.action, detail: r.detail, at: r.created_at, movie: toMovie(r.movies) }))),
    watched: (watched.data as unknown as WatchedRow[]).map((r) => ({ movie: toMovie(r.movies), liked: r.liked, rating: r.rating, source: r.source, at: r.watched_at })),
  };
}

export async function loadWatchedRow(movieId: string): Promise<{ rating: number | null } | null> {
  const { data, error } = await getSupabaseBrowser().from("watched").select("rating").eq("movie_id", movieId).maybeSingle();
  if (error) throw error;
  return data;
}

// Logs a movie as watched without touching anything already saved about it
// (when it was watched, whether the viewer liked it, or their rating).
export async function markWatched(movieId: string, source: WatchedSource) {
  const { error } = await getSupabaseBrowser().from("watched").upsert({ movie_id: movieId, source }, { onConflict: "user_id,movie_id", ignoreDuplicates: true });
  if (error) throw error;
}

// Rating a movie also logs it as watched, since a rating means the viewer saw it.
export async function rateMovie(movieId: string, rating: number, source: WatchedSource) {
  const db = getSupabaseBrowser();
  const { data, error } = await db.from("watched").update({ rating }).eq("movie_id", movieId).select("movie_id");
  if (error) throw error;
  if (data.length) return;
  const { error: insertError } = await db.from("watched").insert({ movie_id: movieId, rating, source });
  if (insertError) throw insertError;
}

export async function unwatch(movieId: string) {
  const { error } = await getSupabaseBrowser().from("watched").delete().eq("movie_id", movieId);
  if (error) throw error;
}
