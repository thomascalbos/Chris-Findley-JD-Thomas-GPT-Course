'use client'

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import {
  CORE, NO_ADJUSTMENTS, QUESTIONS, canNotify, followUps, isOpen, paidServices, randomPick, rankPool, recommend, rationale,
  type Adjustments, type Answers, type Must, type QuestionKey, type Result, type Taste,
} from "./engine";
import { MAX_FAVORITES, deleteSavedData, saveFavorites, saveServicesToAccount, saveSetup, type Viewer } from "./account";
import type { SearchHit } from "./catalog";
import { MatchCount } from "./match-count";
import { MovieLookup, MovieSearch } from "./movie-search";
import { loadNeighbors, loadPool, loadWatched, logPick, saveWatched } from "./picks";
import { loadRandom, pickRandom, rankRandom, type RandomData } from "./random";
import { mustHaveFilter, quizFilter } from "./quiz-filter";
import { feedbackFilter, jump, land, newSeed, secondHop, seededRng, type Feedback, type Jump, type Rng } from "./walk";
import { MOVIES, SERVICES, TRENDING_IDS, movieById, serviceById, type Movie, type ServiceId } from "./movies";
import {
  Chip, Heading, Icon, MovieCard, Panel, Poster, PrimaryButton, SampleTag, SecondaryButton, Stars, TextButton, Toggle,
  WatchLink, inputClass,
} from "./ui";
import { URL_VIEWS } from "./views";

type View = "home" | "tutorial" | "onboarding" | "account" | "questions" | "nearmiss" | "pick" | "reject" | "empty" | "random" | "trending" | "alerts" | "history" | "delete" | "settings";

const pathFor = (v: View, tutorial: boolean) => (tutorial ? "/tutorial" : (URL_VIEWS as readonly string[]).includes(v) ? `/${v}` : "/");
const viewFor = (path: string, tutorial: boolean): View => tutorial ? "tutorial" : URL_VIEWS.find((v) => `/${v}` === path) ?? "home";
type OnboardStep = "services" | "favorites" | "finish";
type Pending = { kind: "alert"; movieId: string } | { kind: "save-pick" };
type Delivery = "email" | "inapp" | "both";
type Alert = { id: number; movieId: string; delivery: Delivery; services: ServiceId[] };
type Import = { username: string; ratings: Record<string, number>; watched: string[]; watchlist: string[] };
type LogEntry = { id: number; movieId: string; event: string; at: string };

const DEMO_EMAIL = "viewer@example.com";
const DELIVERY_LABEL: Record<Delivery, string> = { email: "Email", inapp: "In-app", both: "Email and in-app" };
const NAV = [
  { view: "home", label: "Home", icon: "home" },
  { view: "random", label: "Random", icon: "random" },
  { view: "trending", label: "Trending", icon: "trending" },
  { view: "alerts", label: "Alerts", icon: "alerts" },
] as const;
const REJECT_REASONS = [
  { id: "seen", label: "Seen it" },
  { id: "mood", label: "Wrong mood" },
  { id: "genre", label: "Dislike the genre" },
  { id: "intense", label: "Too intense" },
  { id: "other", label: "Something else" },
] as const;

let nextId = 1;
const stamp = () => new Date().toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function CineMatch({ viewer, initialView = "home" }: { viewer: Viewer | null; initialView?: View }) {
  const router = useRouter();
  const isTutorial = initialView === "tutorial";
  // A viewer who hasn't finished or skipped setup gets it on Home (CM-07).
  const [view, setView] = useState<View>(initialView === "home" && viewer && !viewer.setupDone ? "onboarding" : initialView);
  const [onboardStep, setOnboardStep] = useState<OnboardStep>("services");
  const [detailsId, setDetailsId] = useState<string | null>(null);

  // Account (a real login, CM-03) and what's saved to it (CM-07). History,
  // ratings, and alerts are still sample data kept in memory.
  const [user, setUser] = useState<string | null>(viewer?.email ?? null);
  const [onboarded, setOnboarded] = useState(viewer?.setupDone ?? false);
  const [services, setServices] = useState<ServiceId[]>(viewer?.services ?? []);
  const [imported, setImported] = useState<Import | null>(null);
  const [favorites, setFavorites] = useState<SearchHit[]>(viewer?.favorites ?? []);
  const [markedWatched, setMarkedWatched] = useState<string[]>([]);
  const [myRatings, setMyRatings] = useState<Record<string, number>>({});
  const [log, setLog] = useState<LogEntry[]>([]); // guests' entries are kept for the session and saved on sign-in
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [tutorialNotice, setTutorialNotice] = useState<"save" | "alert" | null>(null);

  // Tonight's questionnaire session
  const [answers, setAnswers] = useState<Answers>({});
  const [must, setMust] = useState<Must>({});
  const [step, setStep] = useState(0);
  const [includeRewatches, setIncludeRewatches] = useState(false);
  const [exclude, setExclude] = useState<string[]>([]);
  const [adjustments, setAdjustments] = useState<Adjustments>(NO_ADJUSTMENTS);
  const [result, setResult] = useState<Result | null>(null);
  const [flowStart, setFlowStart] = useState(0);

  // Real picks (CM-10) for logged-in viewers: the movies that meet tonight's Must
  // haves, the session's random seed, and how many picks it has shown. The
  // tutorial and logged-out visitors keep the sample movies.
  const session = useRef<{ id: string; seed: number; rng: Rng; step: number; pool: Movie[] } | null>(null);
  const [finding, setFinding] = useState(false);
  const [findFailed, setFindFailed] = useState(false);
  const [askLiked, setAskLiked] = useState(false);
  const real = !isTutorial && !!viewer && !!user;

  // Random page and alert draft
  const [randomMovie, setRandomMovie] = useState<Movie | null>(null);
  const [randomPersonal, setRandomPersonal] = useState(false);
  const [randomStatus, setRandomStatus] = useState<"idle" | "loading" | "failed">("idle");
  const randomData = useRef<RandomData | null>(null); // loaded once per visit, so Another random pick doesn't refetch
  const [draftAlert, setDraftAlert] = useState<{ movieId: string; delivery: Delivery } | null>(null);

  // Delete account
  const [deleteReturn, setDeleteReturn] = useState<View>("home");
  const [deleteText, setDeleteText] = useState("");
  const [deleteFailed, setDeleteFailed] = useState(false);

  const taste: Taste = useMemo(
    () => isTutorial
      ? { services: [], favorites: [], ratings: {}, watchlist: [], watched: [] }
      : {
          services,
          // Saved favorites count as taste, so the quiz skips the audience-score
          // question. Picks still come from the sample movies until CM-10, and
          // the engine ignores favorites it can't find there.
          favorites: favorites.map((f) => f.id),
          ratings: imported?.ratings ?? {},
          watchlist: imported?.watchlist ?? [],
          watched: [...new Set([...(imported?.watched ?? []), ...markedWatched])],
        },
    [isTutorial, services, favorites, imported, markedWatched],
  );
  const steps = useMemo(() => [...CORE, ...(answers.time ? followUps(answers, taste) : [])], [answers, taste]);
  const pick = result && result.kind !== "empty" ? result.movie : null;

  function go(v: View) {
    setTutorialNotice(null);
    setDetailsId(null);
    setView(v);
    if (typeof window !== "undefined") {
      const path = pathFor(v, isTutorial);
      if (window.location.pathname !== path) window.history.pushState(null, "", path);
      window.scrollTo({ top: 0 });
    }
  }

  // Browser Back and Forward move between screens that have an address.
  useEffect(() => {
    const onPop = () => {
      setDetailsId(null);
      setView(viewFor(window.location.pathname, isTutorial));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isTutorial]);

  async function signOut() {
    await getSupabaseBrowser().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  function addLog(movieId: string, event: string) {
    if (isTutorial) return;
    setLog((l) => [{ id: nextId++, movieId, event, at: stamp() }, ...l]);
  }

  // ----- Accounts -----

  function askForAccount(p: Pending) {
    setPending(p);
    go("account");
  }

  function signIn() {
    setUser(DEMO_EMAIL);
    if (view === "account") {
      if (onboarded) resume();
      else {
        setOnboardStep("services");
        go("onboarding");
      }
    }
  }

  function resume() {
    const p = pending;
    setPending(null);
    setOnboarded(true);
    if (p?.kind === "alert") {
      setDraftAlert((d) => (d?.movieId === p.movieId ? d : { movieId: p.movieId, delivery: "both" }));
      go("alerts");
    } else if (p?.kind === "save-pick") go("pick");
    else go("home");
  }

  function openDeleteAccount() {
    setDeleteReturn(view === "delete" ? "home" : view);
    setDeleteText("");
    go("delete");
  }

  function cancelDeleteAccount() {
    setDeleteText("");
    go(deleteReturn);
  }

  // Wipes everything tied to the account and logs out. The email stays on the
  // approved list, so logging in again starts with an empty account and setup
  // (see CM-03 in the PRD). Services and favorites are deleted from the
  // database; history, ratings, and alerts are still in memory only.
  async function deleteAccount() {
    if (deleteText.trim() !== "DELETE") return;
    setDeleteFailed(false);
    try {
      await deleteSavedData();
    } catch {
      setDeleteFailed(true); // nothing is cleared or logged out, so the viewer can try again
      return;
    }
    setUser(null);
    setOnboarded(false);
    setOnboardStep("services");
    setServices([]);
    setImported(null);
    setFavorites([]);
    setMarkedWatched([]);
    setMyRatings({});
    setLog([]);
    setAlerts([]);
    setPending(null);
    setDraftAlert(null);
    setRandomMovie(null);
    setRandomPersonal(false);
    setRandomStatus("idle");
    randomData.current = null;
    setIncludeRewatches(false);
    setAnswers({});
    setMust({});
    setStep(0);
    setExclude([]);
    setAdjustments(NO_ADJUSTMENTS);
    setResult(null);
    setDeleteText("");
    await getSupabaseBrowser().auth.signOut();
    router.replace("/login?deleted=1");
    router.refresh();
  }

  // ----- Questionnaire -----

  function startFlow() {
    if (isTutorial) {
      setAnswers({});
      setMust({});
      setIncludeRewatches(false);
    }
    setTutorialNotice(null);
    setStep(0);
    setExclude([]);
    setAdjustments(NO_ADJUSTMENTS);
    setResult(null);
    setFlowStart(Date.now());
    go("questions");
  }

  function setAnswer(key: QuestionKey, value: string) {
    const q = QUESTIONS[key];
    const current = answers[key] ?? [];
    let next: string[];
    if (!q.multi) next = [value];
    else if (value === q.exclusive) next = current.includes(value) ? [] : [value];
    else {
      const without = current.filter((v) => v !== q.exclusive);
      next = without.includes(value) ? without.filter((v) => v !== value) : without.length < q.multi ? [...without, value] : without;
    }
    const keepPrimary = key !== "genres" || (!!answers.primaryGenre && next.includes(answers.primaryGenre));
    setAnswers({ ...answers, [key]: next, primaryGenre: keepPrimary ? answers.primaryGenre : undefined });
    if (isOpen(next)) setMust({ ...must, [key]: false });
  }

  function run(nextExclude: string[], nextAdj: Adjustments, nextTaste = taste) {
    const r = recommend({
      answers, asked: steps, must, taste: nextTaste, services, includeRewatches, exclude: nextExclude, adjustments: nextAdj,
    });
    setResult(r);
    if (r.kind === "pick") {
      setExclude([...nextExclude, r.movie.id]);
      addLog(r.movie.id, "Recommended");
      go("pick");
    } else go(r.kind === "nearmiss" ? "nearmiss" : "empty");
  }

  function revealNearMiss() {
    if (result?.kind !== "nearmiss") return;
    const movie = result.movie;
    const why = rationale(movie, answers, steps, taste, services);
    const text = `${why} It misses your Must have: ${result.misses.join("; ")}.`;
    if (real) return showPick(movie, text, exclude, { from: "", band: "landing" }, "closest match, with your OK");
    setResult({ kind: "pick", movie, rationale: text });
    setExclude([...exclude, movie.id]);
    addLog(movie.id, "Recommended (closest match, with your OK)");
    go("pick");
  }

  function adjustAnswers() {
    // Jump to the question behind the first missed Must have so the viewer can loosen it.
    // A missed service requirement lands on the first question, where the session bar shows it.
    const missed = result?.kind === "nearmiss" ? result.missedKeys : [];
    setStep(Math.max(0, steps.findIndex((k) => missed.includes(k))));
    go("questions");
  }

  function reject(reason: (typeof REJECT_REASONS)[number]["id"]) {
    if (!pick) return;
    const label = REJECT_REASONS.find((r) => r.id === reason)!.label;
    addLog(pick.id, `Not this one: ${label.toLowerCase()}`);
    const adj = { ...adjustments };
    let nextTaste = taste;
    if (reason === "seen" && !isTutorial) {
      setMarkedWatched((w) => [...w, pick.id]);
      nextTaste = { ...taste, watched: [...taste.watched, pick.id] };
    }
    if (reason === "mood") adj.avoidMoods = [...adj.avoidMoods, ...pick.moods];
    if (reason === "genre") {
      const wanted = answers.genres ?? [];
      const unwanted = pick.genres.filter((g) => !wanted.includes(g));
      adj.avoidGenres = [...adj.avoidGenres, ...(unwanted.length ? unwanted : pick.genres.slice(0, 1))];
    }
    if (reason === "intense") adj.maxIntensity = Math.max(1, pick.intensity - 1);
    setAdjustments(adj);
    if (real) {
      const s = session.current;
      if (s) void logPick({ sessionId: s.id, seed: s.seed, step: s.step, movieId: pick.id, action: "not_this_one", detail: reason });
      if (reason === "seen") saveWatched(pick.id, null).catch(() => {}); // kept for the session either way
      void nextPick({ kind: "not_this_one", reason }, adj, nextTaste);
      return;
    }
    run(exclude, adj, nextTaste);
  }

  // ----- Real picks (CM-10) -----

  function showPick(movie: Movie, text: string, nextExclude: string[], j: Jump, note?: string) {
    const s = session.current!;
    s.step += 1;
    setResult({ kind: "pick", movie, rationale: text });
    setExclude([...nextExclude, movie.id]);
    setAskLiked(false);
    addLog(movie.id, note ? `Recommended (${note})` : "Recommended");
    void logPick({ sessionId: s.id, seed: s.seed, step: s.step, movieId: movie.id, action: "shown", jump: j });
    go("pick");
  }

  // Quiz finished: load every movie that meets the Must haves, then land on one
  // of the best fits at random.
  async function startPicks() {
    setFinding(true);
    setFindFailed(false);
    try {
      const [pool, saved] = await Promise.all([loadPool(mustHaveFilter(answers, steps, must, services)), loadWatched()]);
      const seed = newSeed();
      session.current = { id: crypto.randomUUID(), seed, rng: seededRng(seed), step: 0, pool };
      const nextTaste = { ...taste, watched: [...new Set([...taste.watched, ...saved])] };
      if (saved.length) setMarkedWatched((w) => [...new Set([...w, ...saved])]);
      const input = { answers, asked: steps, must, taste: nextTaste, services, includeRewatches, exclude: [], adjustments: NO_ADJUSTMENTS };
      const { eligible, nearMiss, why } = rankPool(input, pool);
      const landed = land(eligible, session.current.rng);
      if (landed) return showPick(landed.movie, why(landed.movie), [], { from: "", band: "landing" });
      // Nothing meets every Must have: find the closest movie among the popular ones.
      const r = pool.length ? nearMiss() : rankPool(input, await loadPool({})).nearMiss();
      setResult(r);
      go(r.kind === "nearmiss" ? "nearmiss" : "empty");
    } catch {
      setFindFailed(true);
    } finally {
      setFinding(false);
    }
  }

  // After feedback: jump along the current pick's similar movies (CM-14), or land
  // again on the whole pool if none of them qualifies.
  async function nextPick(feedback: Feedback, adj: Adjustments, nextTaste: Taste) {
    const s = session.current;
    if (!s || !pick) return;
    const input = { answers, asked: steps, must, taste: nextTaste, services, includeRewatches, exclude, adjustments: adj };
    const { eligible, nearMiss, why } = rankPool(input, s.pool);
    if (!eligible.length) {
      const r = nearMiss();
      setResult(r.kind === "nearmiss" ? r : { kind: "empty" });
      go(r.kind === "nearmiss" ? "nearmiss" : "empty");
      return;
    }
    const neighbors = await loadNeighbors(pick.id).catch(() => []);
    const j = jump(pick, feedback, neighbors, eligible, s.rng);
    if (j) return showPick(j.pick.movie, why(j.pick.movie), exclude, j.jump);
    // None of the similar movies qualifies (often after Wrong mood, since similar
    // movies tend to share a mood): try the ones two jumps away.
    const theirs = await Promise.all(neighbors.slice(0, 8).map((n) => loadNeighbors(n.id).catch(() => [])));
    const j2 = jump(pick, feedback, secondHop(pick.id, neighbors, theirs), eligible, s.rng);
    if (j2) return showPick(j2.pick.movie, why(j2.pick.movie), exclude, { ...j2.jump, hops: 2 });
    // No similar movie qualifies: land again on the whole pool, still honoring the
    // feedback (a different mood, a calmer movie) when anything does.
    const keep = feedbackFilter(feedback, pick);
    const landed = land(eligible.filter((r) => keep(r.movie)), s.rng) ?? land(eligible, s.rng)!;
    showPick(landed.movie, why(landed.movie), exclude, { from: pick.id, band: "landing", widened: true });
  }

  function alreadyWatched(liked: boolean | null) {
    if (!pick || !session.current) return;
    const s = session.current;
    addLog(pick.id, `Already watched${liked === true ? ", liked it" : liked === false ? ", didn't like it" : ""}`);
    void logPick({ sessionId: s.id, seed: s.seed, step: s.step, movieId: pick.id, action: "already_watched", detail: liked === null ? undefined : liked ? "liked" : "disliked" });
    saveWatched(pick.id, liked).catch(() => {}); // kept for the session either way
    setMarkedWatched((w) => [...w, pick.id]);
    void nextPick({ kind: "already_watched", liked }, adjustments, { ...taste, watched: [...taste.watched, pick.id] });
  }

  function watch(movie: Movie, service: ServiceId) {
    if (isTutorial) return;
    const secs = flowStart && pick?.id === movie.id ? ` after ${Math.round((Date.now() - flowStart) / 1000)}s` : "";
    addLog(movie.id, `Watch handoff to ${serviceById(service).name}${secs}`);
    const s = session.current;
    if (real && s && pick?.id === movie.id) void logPick({ sessionId: s.id, seed: s.seed, step: s.step, movieId: movie.id, action: "watch", detail: service });
  }

  function notify(movieId: string) {
    setDraftAlert({ movieId, delivery: draftAlert?.movieId === movieId ? draftAlert.delivery : "both" });
    go("alerts");
  }

  // Settings (CM-13, CM-17). Random's cached pick was chosen with the old services
  // and favorites, so the next visit rolls fresh.
  async function saveSettings(next: ServiceId[], nextFavorites: SearchHit[]) {
    await saveServicesToAccount(next); // throws on failure, so Settings can say so
    setServices(next);
    await saveFavorites(nextFavorites.map((f) => f.id));
    setFavorites(nextFavorites);
    setRandomMovie(null);
    randomData.current = null;
  }

  function openRandom() {
    if (!randomMovie) void rollRandom();
    go("random");
  }

  // Signed-in viewers pick from the real catalog (CM-11); the tutorial and guests
  // keep the sample movies, as the quiz does.
  async function rollRandom() {
    const current = randomMovie ? [randomMovie.id] : [];
    if (!real) {
      const r = randomPick(taste, includeRewatches, current);
      setRandomMovie(r?.movie ?? null);
      setRandomPersonal(r?.personal ?? false);
      if (r) addLog(r.movie.id, "Random pick");
      return;
    }
    if (!randomData.current) {
      setRandomStatus("loading");
      try {
        randomData.current = await loadRandom(services, taste.favorites);
      } catch {
        setRandomStatus("failed");
        return;
      }
    }
    const d = randomData.current;
    if (d.watched.length) setMarkedWatched((w) => [...new Set([...w, ...d.watched])]);
    const personal = services.length > 0 || taste.favorites.length > 0;
    const movie = pickRandom(rankRandom(d.pool, {
      watched: [...taste.watched, ...d.watched], includeRewatches, exclude: current, favorites: taste.favorites, similar: d.similar, personal,
    }));
    setRandomMovie(movie);
    setRandomPersonal(personal);
    setRandomStatus("idle");
    if (movie) addLog(movie.id, "Random pick");
  }

  const navActive = (v: View) => view === v || (v === "home" && ["questions", "pick", "reject", "nearmiss", "empty", "history"].includes(view));

  // ----- Screens -----

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <header className="sticky top-0 z-20 border-b border-teal/10 bg-ivory/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3">
          <button type="button" onClick={() => go(isTutorial ? "tutorial" : "home")} className="font-display text-2xl md:text-[28px]">
            Cine<span className="text-brick">Match</span>
          </button>
          {isTutorial ? (
            <nav aria-label="Primary" className="hidden md:flex">
              <button type="button" aria-current="page" onClick={() => go("tutorial")} className="flex min-h-11 items-center rounded-full bg-teal px-4 text-[15px] font-medium text-ivory">
                Tutorial
              </button>
            </nav>
          ) : <nav aria-label="Primary" className="hidden gap-1 md:flex">
            {NAV.map((n) => (
              <button
                key={n.view}
                type="button"
                aria-current={navActive(n.view) ? "page" : undefined}
                onClick={() => (n.view === "random" ? openRandom() : go(n.view))}
                className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium ${navActive(n.view) ? "bg-teal text-ivory" : "hover:bg-sand"}`}
              >
                <Icon name={n.icon} /> {n.label}
              </button>
            ))}
          </nav>}
          <AccountControl user={user} onSignIn={() => router.push("/login")} onHistory={() => go("history")} onSettings={() => go("settings")} onSignOut={signOut} onDelete={openDeleteAccount} />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {view === "tutorial" && (
          <div className="space-y-6">
            <section className="rounded-3xl bg-teal p-6 text-ivory md:p-10">
              <p className="inline-flex items-center rounded-full border border-cream/70 bg-cream px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal shadow-sm">
                Guided sample - no account needed
              </p>
              <h1 className="mt-4 font-display text-[32px] leading-tight md:text-[40px]">Try CineMatch before you log in</h1>
              <p className="mt-3 max-w-xl text-ivory/90">
                Answer the sample quiz, see why a movie fits, and ask for a different pick. Every movie and availability option in this tutorial is illustrative.
              </p>
              <button type="button" onClick={startFlow} className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-cream px-6 text-base font-medium text-teal hover:bg-ivory">
                Start tutorial
              </button>
            </section>
            <Panel className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-[22px]">Ready to make it yours?</h2>
                <p className="text-plum">Log in to save picks, create alerts, and use your own preferences.</p>
              </div>
              <PrimaryButton onClick={() => router.push("/login")}>Get started</PrimaryButton>
            </Panel>
          </div>
        )}

        {view === "home" && (
          <div className="space-y-8">
            <section className="rounded-3xl bg-teal p-6 text-ivory md:p-10">
              <p className="text-xs font-medium uppercase tracking-widest text-cream">Tonight at the counter</p>
              <h1 className="mt-2 font-display text-[32px] leading-tight md:text-[40px]">One movie worth watching. No endless scrolling.</h1>
              <p className="mt-3 max-w-xl text-ivory/90">
                Answer three quick questions (maybe a couple more). I&apos;ll hand you one pick and tell you exactly why.
              </p>
              <button
                type="button"
                onClick={startFlow}
                className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-cream px-6 text-base font-medium text-teal hover:bg-ivory"
              >
                Find tonight&apos;s movie
              </button>
            </section>

            <MovieLookup services={services} />

            {!onboarded && (
              <Panel className="flex flex-col gap-4 border-dashed sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-[22px]">Set up your taste <span className="text-base text-plum">(optional)</span></h2>
                  <p className="text-plum">Your streaming services and up to five favorites. Skip it and I&apos;ll still find you something.</p>
                </div>
                <SecondaryButton onClick={() => { setOnboardStep("services"); go("onboarding"); }}>Set up</SecondaryButton>
              </Panel>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { v: "random" as const, title: "Random pick", body: "Skip the questions. One movie from your saved taste." },
                { v: "trending" as const, title: "Top 5 trending", body: "Five sample favorites across every service." },
                { v: "alerts" as const, title: "Alerts", body: "Hear when a movie lands on your paid services." },
              ].map((t) => (
                <button
                  key={t.v}
                  type="button"
                  onClick={() => (t.v === "random" ? openRandom() : go(t.v))}
                  className="rounded-2xl border-2 border-teal/15 bg-white/60 p-4 text-left hover:border-teal"
                >
                  <p className="font-display text-[22px]">{t.title}</p>
                  <p className="text-[15px] text-plum">{t.body}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <TextButton onClick={() => go("history")}>Your history</TextButton>
              <SampleTag>Demo: availability, scores, trends, and imports are sample data</SampleTag>
            </div>
          </div>
        )}

        {view === "onboarding" && (
          <Onboarding
            step={onboardStep}
            setStep={setOnboardStep}
            services={services}
            favorites={favorites}
            onSaved={(s, f) => { setServices(s); setFavorites(f); setOnboarded(true); }}
            pending={pending}
            onFinish={resume}
            onFind={() => { setPending(null); startFlow(); }}
            onHome={() => go("home")}
          />
        )}

        {view === "account" && (
          <div className="mx-auto max-w-lg">
            <Heading
              eyebrow="Account"
              title={pending ? "Let's save that for you" : "Sign in"}
              subtitle={
                pending?.kind === "alert"
                  ? `Alerts live on an account. Create one and I'll hang on to ${movieById(pending.movieId).title} for you.`
                  : pending?.kind === "save-pick"
                    ? `History lives on an account. Create one and ${pick?.title ?? "your pick"} stays right where you left it.`
                    : "Save favorites, history, and alerts to an account."
              }
            />
            <Panel className="space-y-3">
              <SampleTag>Sample account: no real sign-in happens</SampleTag>
              <input readOnly aria-label="Email" value={DEMO_EMAIL} className={inputClass} />
              <input readOnly aria-label="Password" type="password" value="password" className={inputClass} />
              <div className="flex flex-col gap-2 sm:flex-row">
                <PrimaryButton onClick={signIn}>Create account</PrimaryButton>
                <SecondaryButton onClick={signIn}>Sign in</SecondaryButton>
                <TextButton onClick={() => { const p = pending; setPending(null); go(p?.kind === "alert" ? "alerts" : p ? "pick" : "home"); }}>
                  Not now
                </TextButton>
              </div>
            </Panel>
          </div>
        )}

        {view === "questions" && (() => {
          const key = steps[step];
          const q = QUESTIONS[key];
          const value = answers[key] ?? [];
          const isCore = step < CORE.length;
          const last = step === steps.length - 1;
          return (
            <div className="mx-auto max-w-2xl">
              <Progress step={step} steps={steps} />
              <Panel className="mt-4">
                <h1 className="text-xl font-medium md:text-[22px]">{q.title}</h1>
                {q.help && <p className="mt-1 text-[15px] text-plum">{q.help}</p>}
                <div className="mt-5 flex flex-wrap gap-2">
                  {q.options.map((o) => (
                    <Chip key={o.value} selected={value.includes(o.value)} onClick={() => setAnswer(key, o.value)}>{o.label}</Chip>
                  ))}
                </div>
                {q.multi && value.length > 0 && !isOpen(value) && (
                  <p className="mt-2 text-[14px] text-plum" aria-live="polite">{value.length} of {q.multi} selected</p>
                )}
                {key === "genres" && !isOpen(value) && value.length > 1 && (
                  <div className="mt-4">
                    <p className="text-[14px] font-medium">Primary genre <span className="font-normal text-plum">(optional): every pick will include it</span></p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {value.map((g) => (
                        <Chip key={g} selected={answers.primaryGenre === g} onClick={() => setAnswers({ ...answers, primaryGenre: answers.primaryGenre === g ? undefined : g })}>★ {g}</Chip>
                      ))}
                    </div>
                  </div>
                )}
                {key === "genres" && !isOpen(value) && (
                  <p className="mt-5 border-t border-teal/10 pt-4 text-[14px] text-plum">
                    Genre is always a requirement: every pick will be {answers.primaryGenre && value.includes(answers.primaryGenre) ? answers.primaryGenre.toLowerCase() : value.map((g) => g.toLowerCase()).join(" or ")}.
                  </p>
                )}
                {key !== "occasion" && key !== "genres" && (
                  <div className="mt-5 border-t border-teal/10 pt-4">
                    <Toggle
                      label="Must have"
                      checked={!!must[key]}
                      disabled={isOpen(value)}
                      onChange={(v) => setMust({ ...must, [key]: v })}
                      hint={isOpen(value) ? "Pick a specific answer to make it a requirement." : "Unmarked answers can flex a little for a better fit."}
                    />
                  </div>
                )}
                {!isTutorial && <MatchCount filter={quizFilter(answers, steps.slice(0, step + 1), services)} onServices={services.length > 0} />}
              </Panel>

              <SessionBar
                services={services}
                mustServices={!!must.services}
                setMustServices={(v) => setMust({ ...must, services: v })}
                includeRewatches={includeRewatches}
                setIncludeRewatches={setIncludeRewatches}
                watchedCount={taste.watched.length}
              />

              <div className="mt-6 flex items-center justify-between gap-3">
                <SecondaryButton onClick={() => (step === 0 ? go(isTutorial ? "tutorial" : "home") : setStep(step - 1))}>Back</SecondaryButton>
                <PrimaryButton disabled={!value.length || finding} onClick={() => (last ? (real ? void startPicks() : run([], NO_ADJUSTMENTS)) : setStep(step + 1))}>
                  {last ? (finding ? "Finding your movie…" : "Find my movie") : isCore ? "Next" : "Next refinement"}
                </PrimaryButton>
              </div>
              {findFailed && last && (
                <p role="alert" className="mt-3 text-[15px] text-brick">I couldn&apos;t reach the movie catalog just now. Your answers are kept; try Find my movie again.</p>
              )}
            </div>
          );
        })()}

        {view === "nearmiss" && result?.kind === "nearmiss" && (
          <div className="mx-auto max-w-2xl">
            <Heading eyebrow="Almost" title="Nothing checks every Must have" />
            <Panel className="space-y-4">
              <p>
                The closest movie {real ? "in the catalog" : "in the sample catalog"} fits most of your answers, but {result.misses.join("; ")}.
              </p>
              <p className="text-plum">Want to see it anyway? I won&apos;t show the title unless you say so.</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <PrimaryButton onClick={revealNearMiss}>Show me anyway</PrimaryButton>
                <SecondaryButton onClick={adjustAnswers}>Adjust my answers</SecondaryButton>
              </div>
            </Panel>
          </div>
        )}

        {view === "empty" && (
          <div className="mx-auto max-w-2xl">
            <Heading eyebrow="No more picks" title={real ? "I've run out of movies for these answers" : "I've run out of sample movies for these answers"} subtitle="Every title that fits has been shown or is marked watched." />
            <div className="flex flex-col gap-2 sm:flex-row">
              <PrimaryButton onClick={adjustAnswers}>Adjust my answers</PrimaryButton>
              {!includeRewatches && taste.watched.length > 0 && (
                <SecondaryButton onClick={() => { setIncludeRewatches(true); setStep(0); go("questions"); }}>Include rewatches</SecondaryButton>
              )}
            </div>
          </div>
        )}

        {view === "pick" && result?.kind === "pick" && (
          <div>
            <Heading eyebrow={isTutorial ? "Tutorial pick" : "Tonight's pick"} title="Here's your movie" />
            <MovieCard movie={result.movie} services={isTutorial ? [] : services} rationale={result.rationale} sampleMovie={isTutorial}>
              <WatchLink movie={result.movie} services={isTutorial ? [] : services} onWatch={(s) => watch(result.movie, s)} />
              <div className="flex flex-wrap gap-2">
                <SecondaryButton onClick={() => go("reject")}>Not this one</SecondaryButton>
                {real && <SecondaryButton onClick={() => setAskLiked(true)} aria-expanded={askLiked}>Already watched</SecondaryButton>}
                {isTutorial ? (
                  <>
                    <SecondaryButton onClick={() => setTutorialNotice("alert")}>Create alert</SecondaryButton>
                    <TextButton onClick={() => setTutorialNotice("save")}>Save to history</TextButton>
                  </>
                ) : canNotify(result.movie, services) && <SecondaryButton onClick={() => notify(result.movie.id)}>Notify me</SecondaryButton>}
                {!isTutorial && (user ? (
                  <span className="inline-flex min-h-11 items-center text-[14px] text-plum">✓ Saved to your history</span>
                ) : (
                  <TextButton onClick={() => askForAccount({ kind: "save-pick" })}>Save to history</TextButton>
                ))}
              </div>
              {real && askLiked && (
                <div role="group" aria-label="Did you like it?" className="rounded-xl border border-teal/20 bg-cream/40 p-4">
                  <p className="font-medium">Did you like it?</p>
                  <p className="mt-1 text-[15px] text-plum">I&apos;ll save it as watched and use your answer for the next pick.</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <SecondaryButton onClick={() => alreadyWatched(true)}>👍 Yes, more like it</SecondaryButton>
                    <SecondaryButton onClick={() => alreadyWatched(false)}>👎 Not really</SecondaryButton>
                    <TextButton onClick={() => alreadyWatched(null)}>Skip</TextButton>
                  </div>
                </div>
              )}
              {tutorialNotice && (
                <div role="status" className="rounded-xl border border-brick/30 bg-sand p-4">
                  <p className="font-medium">That needs an account</p>
                  <p className="mt-1 text-[15px] text-plum">
                    {tutorialNotice === "alert" ? "Log in to create alerts for real movie availability." : "Log in to save picks to your history."} Nothing from the tutorial was saved.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <PrimaryButton onClick={() => router.push("/login")}>Log in</PrimaryButton>
                    <SecondaryButton onClick={() => setTutorialNotice(null)}>Keep exploring</SecondaryButton>
                  </div>
                </div>
              )}
            </MovieCard>
            {isTutorial && (
              <Panel className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-[22px]">You finished the tutorial</h2>
                  <p className="text-plum">Log in when you&apos;re ready for picks you can save and alerts tied to real availability.</p>
                </div>
                <PrimaryButton onClick={() => router.push("/login")}>Get started</PrimaryButton>
              </Panel>
            )}
          </div>
        )}

        {view === "reject" && pick && (
          <div className="mx-auto max-w-2xl">
            <Heading eyebrow="One quick question" title="Not the one? What missed the mark?" subtitle={`I'll keep your answers and skip ${pick.title}.`} />
            {isTutorial && <p className="mb-4"><SampleTag>Sample movie - no real availability</SampleTag></p>}
            <div className="grid gap-2 sm:grid-cols-2">
              {REJECT_REASONS.map((r) => (
                <SecondaryButton key={r.id} onClick={() => reject(r.id)} className="justify-start">{r.label}</SecondaryButton>
              ))}
            </div>
            <TextButton className="mt-4" onClick={() => go("pick")}>Never mind, go back</TextButton>
          </div>
        )}

        {view === "random" && (
          <div>
            <Heading
              eyebrow="Random pick"
              title="Feeling lucky?"
              subtitle={
                randomPersonal ? "Picked from your saved taste and services. No questions asked."
                : real ? "A well-rated movie on lots of services. Add your services and favorites in setup to make it personal."
                : "A broad sample pick. Add services and favorites in setup for a more personal one."
              }
            />
            <div className="mb-4">
              <Toggle
                label="Include rewatches"
                checked={includeRewatches}
                onChange={setIncludeRewatches}
                hint={taste.watched.length ? `${taste.watched.length} watched titles are skipped unless this is on.` : "Watched titles are skipped by default."}
              />
            </div>
            {randomStatus === "loading" ? (
              <Panel><p role="status">Finding a random pick…</p></Panel>
            ) : randomStatus === "failed" ? (
              <Panel>
                <p role="alert">Couldn&apos;t load movies. Check your connection and try again.</p>
                <PrimaryButton className="mt-4" onClick={() => void rollRandom()}>Try again</PrimaryButton>
              </Panel>
            ) : randomMovie ? (
              <MovieCard movie={randomMovie} services={services}>
                <WatchLink movie={randomMovie} services={services} onWatch={(s) => watch(randomMovie, s)} />
                <div className="flex flex-wrap gap-2">
                  <PrimaryButton onClick={() => void rollRandom()}>Another random pick</PrimaryButton>
                  {canNotify(randomMovie, services) && <SecondaryButton onClick={() => notify(randomMovie.id)}>Notify me</SecondaryButton>}
                </div>
              </MovieCard>
            ) : (
              <Panel>
                <p>Nothing left to pick from. Try turning on Include rewatches.</p>
                <PrimaryButton className="mt-4" onClick={() => void rollRandom()}>Try again</PrimaryButton>
              </Panel>
            )}
          </div>
        )}

        {view === "trending" && (
          <div>
            <Heading eyebrow="Top 5 trending" title="What everyone's renting this week" subtitle="Across all services, including ones you don't have." />
            <p className="mb-4"><SampleTag>Sample trending data: not a live ranking and not personalized</SampleTag></p>
            <ol className="space-y-3">
              {TRENDING_IDS.map((id, i) => {
                const m = movieById(id);
                return (
                  <li key={id}>
                    <Panel className="flex gap-4">
                      <div className="flex flex-col items-center gap-2">
                        <span className="font-display text-2xl text-brick">#{i + 1}</span>
                        <Poster movie={m} size="sm" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <h2 className="font-display text-[22px] leading-tight">{m.title}</h2>
                        <p className="text-[14px] text-plum">{m.year} · {m.runtime} min · Rated {m.rating} · ★ {(m.score ?? 0).toFixed(1)} sample score</p>
                        <p className="text-[14px]">
                          {m.availability.map((a) => `${serviceById(a.service).name} (${a.type === "subscription" ? "subscription" : a.type === "free" ? "free with ads" : "rent"})`).join(" · ")}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <SecondaryButton onClick={() => setDetailsId(id)}>Details</SecondaryButton>
                          {canNotify(m, services) && <SecondaryButton onClick={() => notify(id)}>Notify me</SecondaryButton>}
                        </div>
                      </div>
                    </Panel>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {view === "alerts" && (
          <AlertsPage
            user={user}
            services={services}
            onboarded={onboarded}
            alerts={alerts}
            draft={draftAlert}
            setDraft={setDraftAlert}
            onCreate={(movieId, delivery) => {
              if (!user) return askForAccount({ kind: "alert", movieId });
              setAlerts([{ id: nextId++, movieId, delivery, services: paidServices(services) }, ...alerts]);
              setDraftAlert(null);
            }}
            onRemove={(id) => setAlerts(alerts.filter((a) => a.id !== id))}
            onSetup={() => { setOnboardStep("services"); go("onboarding"); }}
            onDetails={setDetailsId}
            onWatch={watch}
          />
        )}

        {view === "delete" && user && (
          <div className="mx-auto max-w-lg">
            <Heading eyebrow="Account" title="Delete your account?" subtitle={`This permanently removes ${user} and everything saved with it. It can't be undone.`} />
            <Panel className="space-y-4">
              <div>
                <p className="font-medium">What gets deleted</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">
                  <li>{services.length} streaming {services.length === 1 ? "service" : "services"}</li>
                  <li>{favorites.length} {favorites.length === 1 ? "favorite" : "favorites"}</li>
                  <li>{log.length} history {log.length === 1 ? "entry" : "entries"} and {Object.keys(myRatings).length} of your ratings</li>
                  <li>{alerts.length} {alerts.length === 1 ? "alert" : "alerts"}</li>
                </ul>
              </div>
              <label className="block">
                <span className="text-[15px]">Type <strong>DELETE</strong> to confirm</span>
                <input
                  className={`${inputClass} mt-2`}
                  value={deleteText}
                  onChange={(e) => setDeleteText(e.target.value)}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-describedby="delete-help"
                />
              </label>
              <p id="delete-help" className="text-[13px] text-plum">The Delete button turns on only when the box says DELETE, in capitals.</p>
              {deleteFailed && <p role="alert" className="text-[15px] font-medium text-[#9e4740]">Couldn&apos;t delete your saved data, so nothing was changed. Try again in a moment.</p>}
              <div className="flex flex-wrap gap-2">
                {/* Darker brick (#9e4740): 5.8:1 with the ivory label. Plain brick is 4.39:1, below 4.5 (PRD style guide). */}
                <PrimaryButton className="bg-[#9e4740]! hover:bg-[#8a3d37]!" disabled={deleteText.trim() !== "DELETE"} onClick={deleteAccount}>Delete account</PrimaryButton>
                <SecondaryButton onClick={cancelDeleteAccount}>Cancel</SecondaryButton>
              </div>
            </Panel>
          </div>
        )}

        {view === "settings" && user && <Settings saved={services} savedFavorites={favorites} onSave={saveSettings} onCancel={() => go("home")} />}

        {view === "history" && (
          <div>
            <Heading eyebrow="History" title="Your movies" subtitle="Recommendations, Watch handoffs, and your own ratings." />
            {!user ? (
              <Panel className="space-y-3">
                <p>History saves to an account. Create one and anything you&apos;ve seen tonight comes along.</p>
                <PrimaryButton onClick={() => { setPending(null); go("account"); }}>Create account</PrimaryButton>
              </Panel>
            ) : (
              <HistoryList
                log={log}
                watched={taste.watched}
                myRatings={myRatings}
                onToggleWatched={(id) => setMarkedWatched((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))}
                importedWatched={imported?.watched ?? []}
                onRate={(id, n) => setMyRatings({ ...myRatings, [id]: n })}
                onFind={startFlow}
              />
            )}
          </div>
        )}
      </main>

      <footer className="mx-auto max-w-4xl px-4 pb-24 text-[13px] text-plum md:pb-8">
        Movie data from TMDB · Streaming data from JustWatch ·{" "}
        <Link href="/about" className="underline">About</Link>
      </footer>

      {detailsId && (
        <div role="dialog" aria-modal="true" aria-label={movieById(detailsId).title} className="fixed inset-0 z-40 overflow-y-auto bg-teal/60 p-4" onClick={() => setDetailsId(null)}>
          <div className="mx-auto my-8 max-w-3xl bg-ivory rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <MovieCard movie={movieById(detailsId)} services={services}>
              <WatchLink movie={movieById(detailsId)} services={services} onWatch={(s) => watch(movieById(detailsId), s)} />
              <div className="flex flex-wrap gap-2">
                {canNotify(movieById(detailsId), services) && <SecondaryButton onClick={() => notify(detailsId)}>Notify me</SecondaryButton>}
                <SecondaryButton onClick={() => setDetailsId(null)}>Close</SecondaryButton>
              </div>
            </MovieCard>
          </div>
        </div>
      )}

      {!isTutorial && <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 border-t border-teal/15 bg-ivory md:hidden">
        <div className="grid grid-cols-4">
          {NAV.map((n) => (
            <button
              key={n.view}
              type="button"
              aria-current={navActive(n.view) ? "page" : undefined}
              onClick={() => (n.view === "random" ? openRandom() : go(n.view))}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-medium ${navActive(n.view) ? "bg-cream text-teal" : "text-teal/80"}`}
            >
              <Icon name={n.icon} />
              {n.label}
            </button>
          ))}
        </div>
      </nav>}
    </div>
  );
}

// ---------- Pieces ----------

function AccountControl({ user, onSignIn, onHistory, onSettings, onSignOut, onDelete }: { user: string | null; onSignIn: () => void; onHistory: () => void; onSettings: () => void; onSignOut: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  if (!user) return <SecondaryButton onClick={onSignIn}>Sign in</SecondaryButton>;
  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen(!open)}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-plum font-medium text-ivory"
      >
        {user[0].toUpperCase()}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-xl border border-teal/15 bg-ivory p-2 shadow-lg">
          <p className="truncate px-3 py-2 text-[13px] text-plum">{user}</p>
          <button type="button" className="block min-h-11 w-full rounded-lg px-3 text-left hover:bg-sand" onClick={() => { setOpen(false); onHistory(); }}>History</button>
          <button type="button" className="block min-h-11 w-full rounded-lg px-3 text-left hover:bg-sand" onClick={() => { setOpen(false); onSettings(); }}>Settings</button>
          <button type="button" className="block min-h-11 w-full rounded-lg px-3 text-left hover:bg-sand" onClick={() => { setOpen(false); onSignOut(); }}>Sign out</button>
          <button type="button" className="block min-h-11 w-full rounded-lg px-3 text-left text-brick hover:bg-sand" onClick={() => { setOpen(false); onDelete(); }}>Delete account</button>
        </div>
      )}
    </div>
  );
}

function Progress({ step, steps }: { step: number; steps: QuestionKey[] }) {
  const isCore = step < CORE.length;
  const refinements = steps.length - CORE.length;
  return (
    <div>
      <div className="flex gap-1.5" aria-hidden>
        {CORE.map((_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i <= step ? "bg-teal" : "bg-teal/15"}`} />
        ))}
      </div>
      <p className="mt-2 text-[14px] font-medium text-plum" aria-live="polite">
        {isCore
          ? `Question ${step + 1} of 3`
          : `Optional refinement ${step - CORE.length + 1} of ${refinements}`}
      </p>
    </div>
  );
}

function SessionBar(props: {
  services: ServiceId[];
  mustServices: boolean;
  setMustServices: (v: boolean) => void;
  includeRewatches: boolean;
  setIncludeRewatches: (v: boolean) => void;
  watchedCount: number;
}) {
  return (
    <Panel className="mt-4 space-y-2 bg-sand/60">
      <p className="text-[14px] font-medium text-plum">Tonight&apos;s session</p>
      <p className="text-[15px]">
        Services:{" "}
        {props.services.length ? props.services.map((s) => serviceById(s).name).join(", ") : "none selected, so I'll show every way to watch"}
      </p>
      <div className="flex flex-wrap gap-x-6">
        {props.services.length > 0 && (
          <Toggle label="Services are a Must have" checked={props.mustServices} onChange={props.setMustServices} />
        )}
        <Toggle
          label="Include rewatches"
          checked={props.includeRewatches}
          onChange={props.setIncludeRewatches}
          hint={props.watchedCount ? `${props.watchedCount} watched titles skipped when off` : undefined}
        />
      </div>
    </Panel>
  );
}

// Shared by onboarding and Settings.
function ServicePicker({ selected, onChange }: { selected: ServiceId[]; onChange: (s: ServiceId[]) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {SERVICES.map((s) => (
        <Chip key={s.id} selected={selected.includes(s.id)} onClick={() => onChange(selected.includes(s.id) ? selected.filter((x) => x !== s.id) : [...selected, s.id])}>
          {s.name}{s.free && <span className="text-[13px] text-plum">· free with ads</span>}
        </Chip>
      ))}
    </div>
  );
}

// Edits drafts; saved services and favorites change only on Save, which writes
// them to the account (CM-07, CM-17). Leaving unmounts the drafts.
function Settings({ saved, savedFavorites, onSave, onCancel }: {
  saved: ServiceId[];
  savedFavorites: SearchHit[];
  onSave: (s: ServiceId[], f: SearchHit[]) => Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<ServiceId[]>(saved);
  const [picked, setPicked] = useState<SearchHit[]>(savedFavorites);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  async function save() {
    setStatus("saving");
    try {
      await onSave(draft, picked);
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  }
  return (
    <div className="mx-auto max-w-2xl">
      <Heading eyebrow="Settings" title="Your services and favorites" subtitle="Changes are saved to your account when you choose Save changes." />
      <section aria-labelledby="settings-services">
        <h2 id="settings-services" className="font-display text-[22px]">Streaming services</h2>
        <p className="mb-3 text-plum">I&apos;ll favor movies you can already watch. US region.</p>
        <ServicePicker selected={draft} onChange={(s) => { setDraft(s); setStatus("idle"); }} />
      </section>
      <section aria-labelledby="settings-favorites" className="mt-8">
        <h2 id="settings-favorites" className="font-display text-[22px]">All-time favorites</h2>
        <p className="mb-3 text-plum">Up to five. Random picks lean toward movies like these.</p>
        <FavoritesPicker picked={picked} onChange={(f) => { setPicked(f); setStatus("idle"); }} />
      </section>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <PrimaryButton onClick={save} disabled={status === "saving"}>{status === "saving" ? "Saving…" : "Save changes"}</PrimaryButton>
        <SecondaryButton onClick={onCancel}>Cancel</SecondaryButton>
        {status === "saved" && <span role="status" className="inline-flex min-h-11 items-center text-[14px] text-plum">✓ Saved</span>}
      </div>
      {status === "failed" && <p role="alert" className="mt-3 text-[15px] font-medium text-[#9e4740]">Couldn&apos;t save your changes. Check your connection and try again.</p>}
    </div>
  );
}

// Shared by setup and Settings (CM-17): up to five favorites. At five, adding is
// turned off until one is removed; the database enforces the cap too.
function FavoritesPicker({ picked, onChange }: { picked: SearchHit[]; onChange: (f: SearchHit[]) => void }) {
  const full = picked.length >= MAX_FAVORITES;
  return (
    <Panel className="space-y-4">
      <div className="flex flex-wrap gap-2" aria-live="polite">
        {picked.length === 0 && <p className="text-plum">No favorites picked yet.</p>}
        {picked.map((m) => (
          <span key={m.id} className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-teal bg-cream pl-4 pr-1 text-[15px] font-medium">
            {m.title} <span className="font-normal text-plum">({m.year})</span>
            <button type="button" aria-label={`Remove ${m.title}`} onClick={() => onChange(picked.filter((x) => x.id !== m.id))} className="h-9 w-9 rounded-full hover:bg-ivory">×</button>
          </span>
        ))}
      </div>
      <p role="status" className="text-[14px] font-medium text-plum">
        {picked.length} of {MAX_FAVORITES} picked{full ? ". Remove one to add a different movie." : ""}
      </p>
      <MovieSearch
        label="Find a favorite"
        onSelect={(m) => { if (!full && !picked.some((x) => x.id === m.id)) onChange([...picked, m]); }}
        action={(m) => (picked.some((x) => x.id === m.id) ? { label: "✓ Picked", disabled: true } : full ? { label: "Add", disabled: true } : { label: "Add" })}
      />
    </Panel>
  );
}

// Account setup (CM-07): services, then up to five favorites, then a summary.
// Choices are drafts until the viewer finishes or skips; then both are saved
// together and setup isn't offered again.
function Onboarding(props: {
  step: OnboardStep;
  setStep: (s: OnboardStep) => void;
  services: ServiceId[];
  favorites: SearchHit[];
  onSaved: (services: ServiceId[], favorites: SearchHit[]) => void;
  pending: Pending | null;
  onFinish: () => void;
  onFind: () => void;
  onHome: () => void;
}) {
  const { step, setStep } = props;
  const [services, setServices] = useState<ServiceId[]>(props.services);
  const [picked, setPicked] = useState<SearchHit[]>(props.favorites);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  async function save(finalServices: ServiceId[], finalFavorites: SearchHit[]) {
    setSaving(true);
    setSaveFailed(false);
    try {
      await saveSetup(finalServices, finalFavorites.map((f) => f.id));
    } catch {
      setSaveFailed(true);
      setSaving(false);
      return;
    }
    setSaving(false);
    setPicked(finalFavorites);
    props.onSaved(finalServices, finalFavorites);
    // Skipping both steps goes straight back (scenario 3); otherwise show the summary.
    if (!finalServices.length && !finalFavorites.length) {
      if (props.pending) props.onFinish();
      else props.onHome();
    } else setStep("finish");
  }

  return (
    <div className="mx-auto max-w-2xl">
      {step !== "finish" && <p className="text-[14px] font-medium text-plum">Setup · step {step === "services" ? 1 : 2} of 2 · all optional</p>}

      {step === "services" && (
        <>
          <Heading title="Which services do you have?" subtitle="I'll favor movies you can already watch. US region." />
          <ServicePicker selected={services} onChange={setServices} />
          <StepButtons onNext={() => setStep("favorites")} nextLabel="Next" onSkip={() => { setServices([]); setStep("favorites"); }} />
        </>
      )}

      {step === "favorites" && (
        <>
          <Heading title="Up to five all-time favorites" subtitle="No ranking, and no need to fill every slot." />
          <FavoritesPicker picked={picked} onChange={setPicked} />
          <StepButtons
            onNext={() => save(services, picked)}
            nextLabel={saving ? "Saving…" : "Finish"}
            onSkip={() => save(services, [])}
            onBack={() => setStep("services")}
            busy={saving}
          />
          {saveFailed && <p role="alert" className="mt-3 text-[15px] font-medium text-[#9e4740]">Couldn&apos;t save your setup. Check your connection and try again.</p>}
        </>
      )}

      {step === "finish" && (
        <>
          <Heading title="You're all set" subtitle="Saved to your account. You can change your services and favorites in Settings." />
          <Panel className="space-y-3">
            <SummaryRow label="Services" value={props.services.length ? props.services.map((s) => serviceById(s).name).join(", ") : "Skipped: I'll show every way to watch"} />
            <SummaryRow label="Favorites" value={props.favorites.length ? props.favorites.map((m) => `${m.title} (${m.year})`).join(", ") : "Skipped"} />
          </Panel>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            {props.pending ? (
              <PrimaryButton onClick={props.onFinish}>Pick up where you left off</PrimaryButton>
            ) : (
              <>
                <PrimaryButton onClick={props.onFind}>Find tonight&apos;s movie</PrimaryButton>
                <SecondaryButton onClick={props.onFinish}>Go to Home</SecondaryButton>
              </>
            )}
            {/* Reopens the steps with the saved choices; finishing again saves the changes. */}
            <TextButton onClick={() => setStep("services")}>Change my picks</TextButton>
          </div>
        </>
      )}
    </div>
  );
}

function StepButtons({ onNext, nextLabel, onSkip, onBack, busy = false }: { onNext: () => void; nextLabel: string; onSkip: () => void; onBack?: () => void; busy?: boolean }) {
  return (
    <div className="mt-6 flex items-center justify-between gap-3">
      <div className="flex gap-4">
        {onBack && <TextButton onClick={onBack} disabled={busy}>Back</TextButton>}
        <TextButton onClick={onSkip} disabled={busy}>Skip</TextButton>
      </div>
      <PrimaryButton onClick={onNext} disabled={busy}>{nextLabel}</PrimaryButton>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[8rem_1fr]">
      <span className="font-medium text-plum">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function AlertsPage(props: {
  user: string | null;
  services: ServiceId[];
  onboarded: boolean;
  alerts: Alert[];
  draft: { movieId: string; delivery: Delivery } | null;
  setDraft: (d: { movieId: string; delivery: Delivery } | null) => void;
  onCreate: (movieId: string, delivery: Delivery) => void;
  onRemove: (id: number) => void;
  onSetup: () => void;
  onDetails: (id: string) => void;
  onWatch: (movie: Movie, service: ServiceId) => void;
}) {
  const { services, draft, setDraft } = props;
  const [query, setQuery] = useState("");
  const paid = paidServices(services);
  const results = query.trim() ? MOVIES.filter((m) => m.title.toLowerCase().includes(query.toLowerCase())).slice(0, 6) : [];
  const draftMovie = draft ? movieById(draft.movieId) : null;
  const includedOn = draftMovie?.availability.find((a) => a.type === "subscription" && paid.includes(a.service));

  // Example states use the viewer's own paid services when possible.
  const examplePaid: ServiceId[] = paid.length ? paid : ["netflix", "hbo"];
  const notIncluded = (m: Movie) => !m.availability.some((a) => a.type === "subscription" && examplePaid.includes(a.service));
  const waitingExample = MOVIES.find((m) => TRENDING_IDS.includes(m.id) && notIncluded(m)) ?? MOVIES.find(notIncluded) ?? MOVIES[0];
  const availableExample = MOVIES.find((m) => m.id !== waitingExample.id && m.availability.some((a) => a.type === "subscription" && a.service === examplePaid[0]))!;

  return (
    <div className="space-y-8">
      <Heading eyebrow="Alerts" title="Tell me when it's on my services" subtitle="An alert tracks one movie becoming included with a paid subscription you selected. Rentals and Tubi don't count." />

      <section>
        <label className="block">
          <span className="mb-1 block font-medium">Search for a movie</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the sample catalog" className={inputClass} />
        </label>
        {query.trim() && (
          <ul className="mt-2 space-y-1">
            {results.length === 0 && <li className="text-plum">No movies match &ldquo;{query}&rdquo; in the sample catalog.</li>}
            {results.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => { setDraft({ movieId: m.id, delivery: draft?.delivery ?? "both" }); setQuery(""); }} className="flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left hover:bg-sand">
                  <span>{m.title} <span className="text-[13px] text-plum">({m.year})</span></span>
                  <span className="text-[14px] font-medium">Select</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {draftMovie && draft && (
        <Panel className="space-y-4">
          <div className="flex gap-4">
            <Poster movie={draftMovie} size="sm" />
            <div>
              <p className="text-[14px] font-medium text-plum">New alert</p>
              <h2 className="font-display text-[22px]">{draftMovie.title}</h2>
              <TextButton onClick={() => props.onDetails(draftMovie.id)}>Movie details</TextButton>
            </div>
          </div>
          {includedOn ? (
            <p>Good news: it&apos;s already included with {serviceById(includedOn.service).name} (sample availability). No alert needed.</p>
          ) : paid.length === 0 ? (
            <div className="space-y-3">
              <p>Alerts need at least one paid subscription so I know when one applies. {props.onboarded && props.user ? "You can change your services in Settings, in the account menu." : "You can add services in setup."}</p>
              {!(props.onboarded && props.user) && <SecondaryButton onClick={props.onSetup}>Set up services</SecondaryButton>}
            </div>
          ) : (
            <>
              <p className="text-[15px]">Watching your paid services: {paid.map((s) => serviceById(s).name).join(", ")}</p>
              <fieldset>
                <legend className="mb-2 font-medium">How should I let you know?</legend>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(DELIVERY_LABEL) as Delivery[]).map((d) => (
                    <Chip key={d} selected={draft.delivery === d} onClick={() => setDraft({ ...draft, delivery: d })}>{DELIVERY_LABEL[d]}</Chip>
                  ))}
                </div>
              </fieldset>
              <div className="flex flex-wrap gap-2">
                <PrimaryButton onClick={() => props.onCreate(draft.movieId, draft.delivery)}>{props.user ? "Create alert" : "Create account and save alert"}</PrimaryButton>
                <SecondaryButton onClick={() => setDraft(null)}>Cancel</SecondaryButton>
              </div>
            </>
          )}
        </Panel>
      )}

      {props.alerts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-[22px]">Your alerts</h2>
          {props.alerts.map((a) => (
            <AlertCard key={a.id} movie={movieById(a.movieId)} paid={a.services} delivery={a.delivery} state="waiting" onRemove={() => props.onRemove(a.id)} />
          ))}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-[22px]">What alerts look like</h2>
          <SampleTag>Examples: no real monitoring or delivery</SampleTag>
        </div>
        <AlertCard movie={waitingExample} paid={examplePaid} delivery="both" state="waiting" />
        <AlertCard movie={availableExample} paid={examplePaid} delivery="both" state="available" availableOn={examplePaid[0]} onWatch={props.onWatch} />
      </section>
    </div>
  );
}

function AlertCard({ movie, paid, delivery, state, availableOn, onRemove, onWatch }: {
  movie: Movie; paid: ServiceId[]; delivery: Delivery; state: "waiting" | "available"; availableOn?: ServiceId;
  onRemove?: () => void; onWatch?: (movie: Movie, service: ServiceId) => void;
}) {
  return (
    <Panel className="flex gap-4">
      <Poster movie={movie} size="sm" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-xl">{movie.title}</h3>
          {state === "waiting" ? (
            <span className="rounded-full border-2 border-teal/30 px-2.5 text-[13px] font-medium">◷ Waiting</span>
          ) : (
            <span className="rounded-full bg-plum px-2.5 text-[13px] font-medium text-ivory">● Available now</span>
          )}
        </div>
        <p className="text-[14px] text-plum">Watching: {paid.map((s) => serviceById(s).name).join(", ")} · Delivery: {DELIVERY_LABEL[delivery]}</p>
        {state === "waiting" ? (
          <p className="text-[15px]">Not included on your paid services yet. I&apos;ll let you know if that changes.</p>
        ) : (
          <>
            <div className="rounded-xl border-l-4 border-brick bg-cream/40 p-3 text-[15px]">
              <p className="font-medium text-plum">🔔 Sample notification</p>
              <p>{movie.title} is now included with {serviceById(availableOn!).name}.</p>
            </div>
            <WatchLink movie={movie} services={[availableOn!]} onWatch={(s) => onWatch?.(movie, s)} />
          </>
        )}
        {onRemove && <TextButton onClick={onRemove}>Remove alert</TextButton>}
      </div>
    </Panel>
  );
}

function HistoryList(props: {
  log: LogEntry[];
  watched: string[];
  importedWatched: string[];
  myRatings: Record<string, number>;
  onToggleWatched: (id: string) => void;
  onRate: (id: string, n: number) => void;
  onFind: () => void;
}) {
  const movieIds = [...new Set(props.log.map((e) => e.movieId))];
  if (!movieIds.length)
    return (
      <Panel className="space-y-3">
        <p>Nothing here yet. Your first pick is three questions away.</p>
        <PrimaryButton onClick={props.onFind}>Find tonight&apos;s movie</PrimaryButton>
      </Panel>
    );
  return (
    <ul className="space-y-3">
      {movieIds.map((id) => {
        const m = movieById(id);
        const events = props.log.filter((e) => e.movieId === id);
        const watched = props.watched.includes(id);
        return (
          <li key={id}>
            <Panel className="flex gap-4">
              <Poster movie={m} size="sm" />
              <div className="min-w-0 flex-1 space-y-2">
                <h2 className="font-display text-xl">{m.title}</h2>
                <ul className="text-[14px] text-plum">
                  {events.map((e) => <li key={e.id}>{e.at} · {e.event}</li>)}
                </ul>
                <p className="text-[14px]">Audience: ★ {(m.score ?? 0).toFixed(1)} / 5 <span className="text-plum">(sample)</span></p>
                <div className="flex flex-wrap items-center gap-x-6">
                  <Toggle
                    label="Watched"
                    checked={watched}
                    disabled={props.importedWatched.includes(id)}
                    hint={props.importedWatched.includes(id) ? "From your Letterboxd sample import" : undefined}
                    onChange={() => props.onToggleWatched(id)}
                  />
                  <div>
                    <p className="text-[14px] font-medium">Your rating</p>
                    <Stars label={`Your rating for ${m.title}`} value={props.myRatings[id]} onChange={(n) => props.onRate(id, n)} />
                  </div>
                </div>
              </div>
            </Panel>
          </li>
        );
      })}
    </ul>
  );
}
