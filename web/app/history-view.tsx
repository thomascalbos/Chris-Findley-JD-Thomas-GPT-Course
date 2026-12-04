'use client'

// CM-12: the History screen (past picks and the Watched list), and the
// "I've watched this" control on a movie's details.

import { useEffect, useState } from "react";
import {
  eventLabel, loadHistory, loadWatchedRow, markWatched, rateMovie, unwatch,
  type HistoryMovie, type PastPick, type WatchedEntry, type WatchedSource,
} from "./history";
import { Chip, Panel, Poster, PrimaryButton, SecondaryButton, Stars, TextButton } from "./ui";

const when = (iso: string) => new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });

const SOURCE_LABEL: Record<WatchedSource, string> = { pick: "from a pick", search: "from search", history: "from History" };

// Personal ratings always sit apart from the audience score (PRD: History and ratings).
function AudienceScore({ movie }: { movie: HistoryMovie }) {
  return (
    <p className="text-[14px] text-plum">
      Audience score: {movie.score === null ? "Not enough ratings yet" : `★ ${movie.score.toFixed(1)} / 5`}
    </p>
  );
}

type Tab = "picks" | "watched";

export function History({ onFind, onWatchedChange }: { onFind: () => void; onWatchedChange: (movieId: string, watched: boolean) => void }) {
  const [data, setData] = useState<{ picks: PastPick[]; watched: WatchedEntry[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("picks");
  const [saveFailed, setSaveFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    loadHistory().then((d) => { if (live) { setData(d); setFailed(false); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [attempt]);

  if (failed)
    return (
      <Panel className="space-y-3">
        <p role="alert">Couldn&apos;t load your history. Check your connection and try again.</p>
        <SecondaryButton onClick={() => setAttempt((n) => n + 1)}>Try again</SecondaryButton>
      </Panel>
    );
  if (!data) return <Panel><p role="status" className="text-plum">Loading your history…</p></Panel>;

  if (!data.picks.length && !data.watched.length)
    return (
      <Panel className="space-y-3">
        <p className="font-medium">Nothing here yet.</p>
        <p className="text-plum">Your picks and the movies you log as watched will show up here. Your first pick is three questions away.</p>
        <PrimaryButton onClick={onFind}>Find tonight&apos;s movie</PrimaryButton>
      </Panel>
    );

  const ratingOf = (id: string) => data.watched.find((w) => w.movie.id === id)?.rating ?? undefined;

  // Updates the screen right away and saves in the background; on failure, reloads the saved state.
  async function save(change: () => Promise<void>, local: (d: NonNullable<typeof data>) => NonNullable<typeof data>) {
    setSaveFailed(false);
    setData((d) => (d ? local(d) : d));
    try {
      await change();
    } catch {
      setSaveFailed(true);
      setAttempt((n) => n + 1);
    }
  }

  function rate(movie: HistoryMovie, rating: number) {
    onWatchedChange(movie.id, true);
    void save(() => rateMovie(movie.id, rating, "history"), (d) => {
      const existing = d.watched.find((w) => w.movie.id === movie.id);
      const watched = existing
        ? d.watched.map((w) => (w.movie.id === movie.id ? { ...w, rating } : w))
        : [{ movie, liked: null, rating, source: "history" as const, at: new Date().toISOString() }, ...d.watched];
      return { ...d, watched };
    });
  }

  function remove(movie: HistoryMovie) {
    onWatchedChange(movie.id, false);
    void save(() => unwatch(movie.id), (d) => ({ ...d, watched: d.watched.filter((w) => w.movie.id !== movie.id) }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Chip selected={tab === "picks"} onClick={() => setTab("picks")}>Past picks ({data.picks.length})</Chip>
        <Chip selected={tab === "watched"} onClick={() => setTab("watched")}>Watched ({data.watched.length})</Chip>
      </div>
      {saveFailed && <p role="alert" className="text-[15px] font-medium text-[#9e4740]">Couldn&apos;t save that change. Check your connection and try again.</p>}

      {tab === "picks" && (
        data.picks.length === 0 ? (
          <Panel className="space-y-3">
            <p>No picks yet. Movies you log as watched are under Watched.</p>
            <PrimaryButton onClick={onFind}>Find tonight&apos;s movie</PrimaryButton>
          </Panel>
        ) : (
          <ul className="space-y-3">
            {data.picks.map((p) => (
              <li key={p.movie.id}>
                <Panel className="flex gap-4">
                  <Poster movie={p.movie} size="sm" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="font-display text-xl">{p.movie.title} <span className="text-base text-plum">({p.movie.year})</span></h2>
                    <ul className="text-[14px] text-plum">
                      {p.events.map((e, i) => <li key={i}>{when(e.at)} · {eventLabel(e)}</li>)}
                    </ul>
                    <AudienceScore movie={p.movie} />
                    <div>
                      <p className="text-[14px] font-medium">Your rating <span className="font-normal text-plum">(rating it logs it as watched)</span></p>
                      <Stars label={`Your rating for ${p.movie.title}`} value={ratingOf(p.movie.id)} onChange={(n) => rate(p.movie, n)} />
                    </div>
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
        )
      )}

      {tab === "watched" && (
        data.watched.length === 0 ? (
          <Panel><p>Nothing logged as watched yet. Use I&apos;ve watched this on any movie from search, or Already watched on a pick.</p></Panel>
        ) : (
          <ul className="space-y-3">
            {data.watched.map((w) => (
              <li key={w.movie.id}>
                <Panel className="flex gap-4">
                  <Poster movie={w.movie} size="sm" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="font-display text-xl">{w.movie.title} <span className="text-base text-plum">({w.movie.year})</span></h2>
                    <p className="text-[14px] text-plum">
                      Logged {day(w.at)} {SOURCE_LABEL[w.source]}
                      {w.liked === true ? " · 👍 liked it" : w.liked === false ? " · 👎 didn't like it" : ""}
                    </p>
                    <AudienceScore movie={w.movie} />
                    <div>
                      <p className="text-[14px] font-medium">Your rating</p>
                      <Stars label={`Your rating for ${w.movie.title}`} value={w.rating ?? undefined} onChange={(n) => rate(w.movie, n)} />
                    </div>
                    <TextButton onClick={() => remove(w.movie)}>Remove from watched</TextButton>
                  </div>
                </Panel>
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

// On a movie's details (from search): log it as watched, then rate it.
// Watched movies are never picked again (CM-12 scenario 3).
export function WatchedControl({ movieId, title, onChange }: { movieId: string; title: string; onChange?: (watched: boolean) => void }) {
  const [state, setState] = useState<"loading" | "unwatched" | "watched" | "failed">("loading");
  const [rating, setRating] = useState<number | undefined>();
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let live = true;
    loadWatchedRow(movieId).then(
      (row) => { if (live) { setState(row ? "watched" : "unwatched"); setRating(row?.rating ?? undefined); } },
      () => { if (live) setState("failed"); },
    );
    return () => { live = false; };
  }, [movieId]);

  async function run(change: () => Promise<void>, after: () => void) {
    setSaveFailed(false);
    try {
      await change();
      after();
    } catch {
      setSaveFailed(true);
    }
  }

  if (state === "loading" || state === "failed") return null; // the details still work without it

  return (
    <div className="w-full space-y-2 rounded-xl border border-teal/20 bg-cream/40 p-3">
      {state === "unwatched" ? (
        <SecondaryButton onClick={() => run(() => markWatched(movieId, "search"), () => { setState("watched"); onChange?.(true); })}>
          I&apos;ve watched this
        </SecondaryButton>
      ) : (
        <>
          <p className="text-[15px] font-medium">✓ In your Watched list. I won&apos;t pick it for you.</p>
          <div>
            <p className="text-[14px] font-medium">Your rating <span className="font-normal text-plum">(optional)</span></p>
            <Stars label={`Your rating for ${title}`} value={rating} onChange={(n) => run(() => rateMovie(movieId, n, "search"), () => setRating(n))} />
          </div>
        </>
      )}
      {saveFailed && <p role="alert" className="text-[14px] font-medium text-[#9e4740]">Couldn&apos;t save that. Try again in a moment.</p>}
    </div>
  );
}
