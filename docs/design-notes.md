# CineMatch design notes

How CineMatch is meant to work and why it's built the way it is. CineMatch started from the [product charter](https://docs.google.com/document/d/1ydmbLvxsE3xnzztok1Wo5CBzmCOYiJrDkLZswM2fcTM/edit?tab=t.0) by Jack Arnold and Brendan Shaw (persona, job to be done, child stories, comparables, and their Wizard-of-Oz testing); our team built it. The PRD (`docs/cinematch-prd.md`) has the stories, scenarios, and style guide; this document explains the thinking behind them, and points to the code that carries it out. Sections are lettered to match the course's audit rubric.

Team: Chris Marshall, JD Shannon, Findley Bowie, and Thomas Calbos. Last updated 2026-12-10.

---

## A. Design intent

### A1. The experiment

**What we're finding out:** whether a tired viewer will commit to the first movie a short quiz gives them, instead of browsing. If they will, "one confident pick with a reason" is a better answer to movie-night decision fatigue than another list of options.

**Hypotheses, in testable form.** Each is measured from the pick events the app already saves (see D3, and `web/scripts/oec-report.mts`).

| # | Hypothesis | Measure | We believe it if |
| --- | --- | --- | --- |
| H1 | A single pick with a concrete reason is enough for most viewers to start watching. | First-pick acceptance: sessions with a Watch click on the first pick ÷ sessions where a pick was shown | At least 40% of sessions over 4 weeks with 30+ sessions |
| H2 | The quiz is fast enough that it doesn't replace scrolling with a different chore. | Time from the first pick appearing to Watch (median); quiz time to be added | Median under 2 minutes |
| H3 | When the first pick misses, asking *why* gets to a good movie quickly. | Rejections per session, and any-pick acceptance | Under 2 rejections per session, and any-pick acceptance at least 15 points above first-pick |
| H4 | A pick that fits is worth coming back for. | Viewers who start another session 1 to 14 days after their first | At least 30% of viewers |

**Assumptions underneath them.** If one of these turns out false, the hypotheses above can't be trusted:

- Viewers already pay for the services they'll pick, so availability on *their* services matters more than general popularity.
- Three core questions and a few follow-ups capture enough about tonight. Mood, attention, and intensity tags made from TMDB genres and keywords are good enough (CM-02's spot-check: at least 40 of 50 sensible).
- A Watch click means the viewer committed. We can't see whether they actually watched or liked it, so Already watched and ratings (CM-12) are the only check on that.
- Similar-movie jumps (CM-14) give better second picks than starting over.

**What we've seen so far.** The first report (2026-12-06) covers 9 sessions, almost all from the team testing: 11% first-pick acceptance, a median of 89 seconds from first pick to Watch, and 4.3 rejections per session, with "something else" the most common reason. It's too few sessions, from the wrong people, to judge H1 to H4. But it already suggests the first pick misses often, and that the five rejection reasons don't cover why. Both are things to watch in real-user testing. By 2026-12-10 the report covered 17 sessions from 4 viewers: 18% first-pick acceptance (3 of 17), 2.4 rejections per session, and "something else" still the most common reason. That's still too few to judge, but well short of H1's 40%.

**Why an app, rather than something cheaper.** The cheaper tests came first: the charter's authors ran Wizard-of-Oz sessions, with a person playing the recommender by hand, and we built a clickable mockup (PR #1). Those showed the flow made sense. They couldn't tell us the things the hypotheses depend on:

- **Real availability.** Whether a pick is on *your* services this week needs a real catalog of about 10,000 movies and a weekly refresh. A person can't fake that convincingly.
- **Speed.** Time to Watch is the whole point (H2). A human wizard is slower than the software would be, so Wizard-of-Oz timings understate the idea.
- **Repeat use.** Return visits (H4) and learning from history need accounts that last between sessions.
- **Honest measurement.** Every pick and what the viewer did with it is recorded the same way every time (`pick_events`), with a random seed so sessions can be replayed.

The build was kept cheap: free tiers throughout (C1), and a rules-based matcher before any statistics.

**Early-user voices.** One is real, from the charter team's Wizard-of-Oz round: after answering two of three clarifying questions, a tester said **"just pick something."** The rest are *hypothetical*, written to capture what we expect from Frank.

- "By the time I've opened Netflix, Max, and Hulu, I'm too tired to watch anything." (the problem)
- "Just tell me one thing and why. If I have to compare five, I'm back to scrolling." (why one pick)
- "Don't give me something on a service I cancelled." (why services matter)
- "If it's wrong, let me say *why* it's wrong, not start over." (why Not this one asks a reason)

### A2. Persona, job to be done, situation

**Persona: Frank, the fatigued viewer.** It's 9 p.m. on a weeknight. Frank has finished work and dinner, is on the couch with his phone, and has maybe two hours before bed. He pays for two or three streaming services. He's choosing for himself, though an occasion like date night can shape the pick. What defines him is the situation, not his age or income: low energy, limited time, and too many options.

**Job to be done:** *when I finally sit down for the evening, help me settle on something good to watch fast, so I spend my free time watching instead of deciding.* The job is to end the decision, not to discover movies.

**What Frank does today** (the alternatives CineMatch competes with):

- Scrolls the home screens of two or three apps, often for longer than he meant to, and sometimes gives up.
- Rewatches a comfort show because it takes no decision.
- Asks a partner or friend, or searches "best movies on Netflix right now", which gives lists to browse rather than one answer.
- Uses Netflix's own suggestions, which only cover Netflix.

### A3. Goals and user stories

Frank's goals: decide quickly, trust the pick, and not get stuck when it's wrong. The PRD has every story with all three clauses ("As a… I want to… so that I can…") and two to four Given-When-Then scenarios, at least one of which goes wrong. The key stories, each with an observable OEC that can be measured from saved data:

| Story | What the viewer gets | OEC (observable) |
| --- | --- | --- |
| CM-09 The quiz | A few tap-based questions about tonight | Share of quiz starts that reach a pick; time from first question to pick *(quiz start not yet recorded, see D3)* |
| CM-10 Recommendation and Not this one | One pick with a reason, and a better one after a no | First-pick acceptance (the main OEC); any-pick acceptance; rejections per session |
| CM-11 Random pick | One movie with no questions | Share of Random visits with a Watch click; Another random picks before one *(Random's Watch clicks aren't recorded yet)* |
| CM-12 History and ratings | Past picks, a Watched list, and ratings | Viewers who rate or log at least one movie; return visits within 14 days |
| CM-07 / CM-17 Setup and Settings | Picks that fit their services and taste | Share of viewers with services saved; first-pick acceptance for viewers with setup done vs. skipped |

The CM-10 scenarios are the clearest example of Given-When-Then with a non-happy path: scenario 4 covers "no movie meets all my Must haves", where the viewer is told what the closest movie misses without its title, and sees it only if they agree.

### A4. Testing with users

**Who tested, and how.** All four of us, in two ways:

1. **Scenario testing.** Each of us ran the user tests for the stories we completed: for every story, whoever built it ran each Given-When-Then scenario by hand against the change and recorded what they did, expected, and saw in the pull request. The bigger stories (CM-10, CM-12, CM-13, CM-17) also got browser tests that replay their scenarios (`web/tests/system/`).
2. **Everyday use.** We used the live app for our own movie nights, which is where the sessions in the first OEC report come from.

The limit is that our testers were all on the team, each testing their own stories. We haven't run a test with people outside it. Before we started, the charter's authors ran Wizard-of-Oz rounds with classmates. Their testers wanted to finish faster, so clarifying questions were cut from three to one (charter, Parts 6 to 8).

**What surprised us, and what we did about it.**

- **Scenario testing caught bugs that reading the code didn't.** The pick page crashed on a movie that isn't on any service, and Wrong mood's fallback ignored the mood rule and offered another light-and-funny movie. Both were fixed before CM-10 merged (PR #19), and `web/tests/system/recommend.spec.ts` now replays those scenarios.
- **The first pick missed far more than we expected.** In our own use it was accepted in 1 of 9 sessions (11%, against H1's bar of 40%), with about 4 Not this one per session, and "something else" was the most common reason. That means the five reasons don't capture why we were turning picks down. In response, we built the weekly OEC report to track it, and traced one likely cause: saved favorites don't shape quiz picks yet (B4).

**What the testing told us to change.** After testing, we asked each other what we'd change based on what we saw. None of these is built yet:

| What we'd change | Why | Where the app is today |
| --- | --- | --- |
| Make two of the quiz questions optional | Fewer taps between sitting down and a pick (H2) | Follow-ups are labeled optional, but each needs an answer. Mood and Attention don't offer a "no preference" choice |
| Let viewers type a specific request, such as "80s action", "a Will Ferrell type of comedy", or "Academy Award winner" | The quiz can't express a specific craving | No free text in the quiz. CM-19 covers the agent version, which is on hold for lack of funding (section E); a plain search bar wouldn't need a paid model |
| Add "No for tonight, but yes for the algorithm" to Not this one | Turning a movie down tonight doesn't mean disliking it | The five reasons steer the next pick, but none of them says "I like this, just not tonight" |
| Make it easier to mark a movie watched, and make the Watched list more central | Picks are only as good as what the app knows you've seen | Already watched is on each pick; the Watched list is a tab inside History |
| Show streaming service logos | A crisper look, and quicker to see where a movie is playing | Services are shown by name |

"No for tonight" may also explain part of the "something else" answers above, since it's a reason viewers can't give today. That's a guess until we add it and measure.

Planned next: a recorded test on the live app, now that the tutorial uses the real catalog, measuring first-pick acceptance and time to Watch with people outside the course.

---

## B. Unpacking

### B1. Key MVC components

CineMatch is a single Next.js web app. Each viewer's browser talks to Supabase directly for data, protected by row-level security; there's no separate API server.

| Role | Component | What it does | Where |
| --- | --- | --- | --- |
| **Model** | Postgres tables in Supabase | Movies, where they stream, similar-movie links, and each viewer's services, favorites, watched movies, ratings, and pick events (B3) | `supabase/migrations/` |
| Model | Data access | Small functions that read and write those tables from the browser | `web/app/picks.ts`, `catalog.ts`, `account.ts`, `history.ts`, `random.ts` |
| **Controller** | Pick engine (rules) | Turns quiz answers into criteria, filters by Must haves, scores the rest, explains the pick | `web/app/engine.ts`, `quiz-filter.ts` |
| Controller | Walk (landing and jumps) | Draws the first pick from the best fits; after feedback, jumps along similar movies | `web/app/walk.ts` |
| Controller | Screen state | Which screen is showing, the quiz's answers, the current session | `web/app/cinematch.tsx` |
| Controller | Access | Sends logged-out visitors to login, except the Tutorial and About | `web/proxy.ts` |
| **View** | Screens | Home, quiz, pick, Not this one, Random, Settings, setup, delete account | `web/app/cinematch.tsx` |
| View | Shared parts | Movie card, Watch link, buttons, chips | `web/app/ui.tsx` |
| View | History, search | History and Watched list; movie search and details | `web/app/history-view.tsx`, `movie-search.tsx` |

**Is it one MVC?** For the viewer, yes: one app and one database. But three pieces run outside it and are the key integration points:

1. **Catalog import and weekly refresh** (`web/scripts/import-movies.mts`, `refresh-availability.mts`) pull from the TMDB API into the Model. The refresh runs every Monday in GitHub Actions.
2. **Similarity model** (`web/scripts/similarity.mts`) runs by hand and writes `movie_similarity`, `movie_clusters`, and `movie_neighbors`, which the walk reads.
3. **Login** is Supabase Auth: emailed links, invite-only, with the session in a cookie that `proxy.ts` and the server read.

**Known weakness:** `cinematch.tsx` (about 1,180 lines) mixes view and controller for most screens. Splitting it per screen is the main cleanup we'd do next.

### B2. Key UIs and comparables

**Key UIs, and why they fit Frank's context** (on the couch, on a phone, low attention):

- **The quiz:** one question per screen, tap-only, large targets (about 44 px), with visible progress and no free text. It's built for a thumb and a tired brain.
- **The pick:** one movie, not a list. Poster, a "Why this one" that names his answers, where to watch on his services, and three choices: Watch, Not this one, Already watched.
- **Not this one:** one tap on a reason. It keeps his answers, so he doesn't start over.
- **Random:** no questions at all, for nights when even three taps is too many.

Phone-first, single column, light screens: see the PRD's style guide.

**Comparables, affordance by affordance:**

| Affordance | CineMatch | Netflix "Play Something" | JustWatch | Letterboxd |
| --- | --- | --- | --- | --- |
| One pick vs. a list | One pick | One title, autoplays | Lists and filters | Lists, reviews, diary |
| Across services | All 8 of the viewer's services | Netflix only | Every service | No streaming focus |
| Says why | "Why this one" names your answers | No | No | Friends' reviews |
| Input | 3 to 7 tap questions | None | Filters | None for picking |
| Rejecting a pick | Asks why, steers the next pick | Skip to another | n/a | n/a |
| Learns your taste | Favorites, watched, ratings | Viewing history | Watchlist, likes | Ratings and diary |

What we took from them: Play Something's "just one title" and JustWatch's cross-service availability. What's different: CineMatch explains the pick, and uses the reason for a rejection.

### B3. Model entities

Movies and viewers are the two sides; everything else links them.

```
auth.users (Supabase Auth: one per viewer)
  ├── has one   profiles            services, when setup was done
  ├── has many  favorites           up to 5 movies (a trigger enforces the cap)
  ├── has many  watched             movie, liked?, 1-5 star rating, source (pick, search, history)
  └── has many  pick_events         session, seed, step, movie, action (shown, not this one, already watched, watch), reason or service, jump

movies (about 10,000, from TMDB; id like "tmdb-603")
  ├── has many  movie_availability  service × type (subscription, free, rent)
  ├── has many  availability_changes  service gained or lost, with date (weekly refresh)
  ├── has one   movie_similarity    fingerprint (weighted words) and cluster
  │                └── belongs to movie_clusters  plain-language label, e.g. "cozy adventure comedies"
  └── has many  movie_neighbors     30 most similar movies, ranked, linked both ways
```

There are no is-a relationships (no subtypes). The "has-a" links above are foreign keys.

**How they're represented and stored:** Postgres in Supabase, created by the numbered SQL files in `supabase/migrations/` (run in order in the SQL editor). Mood, genres, and services are text arrays or checked values. The fingerprint is JSON. Row-level security makes every viewer table readable and writable only by its own viewer; the catalog tables are read-only for everyone. Deleting a viewer cascades to all their rows. The app never sees the secret key: it uses the public key, and the database decides what it can read.

### B4. Big-hitter algorithms

**1. Matching: rules, then a weighted random landing** (CM-10; `engine.ts` and `walk.ts`).

1. *Filter.* Must haves are hard filters, and so is genre, always. The database does the first cut (`quiz_movies`), so only fitting movies are downloaded (up to 5,000).
2. *Score.* Every flexible answer that a movie meets adds points (genre 8, time 5, services 4, mood, rating, and attention 3, era and score 2), plus a bonus for the occasion and for covering more of the chosen genres. A movie that shares a genre the viewer turned down loses points.
3. *Land.* The first pick is drawn at random from the 12 best fits, with better fits and higher audience scores more likely. So the same answers can give different, equally good movies (CM-10 scenario 1).
4. *Explain.* "Why this one" is built from the answers the movie meets, never generic praise.

**2. Jumping after feedback** (CM-10 scenarios 2 and 3; `walk.ts`). After Not this one or Already watched, the next pick comes from the current movie's 30 similar movies. The feedback sets how far to jump: "liked it" and "seen it" stay close, "wrong mood" goes a medium distance and requires a different mood but a shared genre, "dislike the genre" goes far, and "too intense" requires a calmer movie. If nothing qualifies, it tries movies two jumps away, then lands again on the whole pool. The random choices use one seed per session, which is saved, so any session can be replayed exactly.

**3. Similarity model** (CM-14; `scripts/similarity.mts`). Each movie gets a fingerprint, a weighted list of its genres, keywords, synopsis words, moods, era, runtime, and attention level, with rare words weighted more (TF-IDF). The 30 nearest movies by cosine similarity become its neighbors, linked both ways so every movie can be reached. Clusters get plain-language labels.

**4. Random pick** (CM-11; `random.ts`). With setup done, it ranks movies on the viewer's services by audience score plus how similar they are to the viewer's favorites; with setup skipped, by audience score plus how many services include them. It then picks one of the top few, so Another random pick varies.

**Edge and corner cases:**

| Case | Handled? | How |
| --- | --- | --- |
| No movie meets every Must have | Yes | Tells the viewer what the closest one misses, without its title; shows it only if they agree (CM-10 scenario 4) |
| Every fitting movie already shown or watched | Yes | "I've run out of movies for these answers", with Adjust my answers or Include rewatches |
| Not this one keeps returning a similar movie | Yes | A rejected movie never returns in the session; the jump filters by the reason |
| Primary genre chosen | Yes | Every pick includes it, including after jumps |
| No similar movie qualifies after feedback | Yes | Tries two jumps away, then lands again on the whole pool |
| Movie has no keywords or synopsis | Yes | Its fingerprint uses genres, runtime, and year (CM-14 scenario 3) |
| Viewer skipped setup | Yes | Picks show every way to watch; Random picks well-rated, widely available movies and says setup would help |
| Catalog can't be reached | Yes | "I couldn't reach the movie catalog", with answers kept |
| Fewer than 200 TMDB votes | Yes | Not in the catalog; scores show "Not enough ratings yet" if missing |
| Saved favorites shaping quiz picks | **No** | Random uses favorites, but the quiz's taste bonus only recognizes the tutorial's sample movies, so favorites from the real catalog are ignored. Fix: look favorites up in the loaded pool or via `movie_neighbors`. |
| Movie leaves a service mid-week | Partly | Availability is at most a week old, and each pick shows when it was checked |

---

## C. Effectuating alternatives

### C1. Stack choices

| Layer | Choice | Why |
| --- | --- | --- |
| Web app | Next.js (React) with Tailwind, TypeScript | The default for a modern web app, well known to AI coding tools, and one codebase for phone and desktop |
| Hosting | Vercel | Made for Next.js: every pull request gets a preview, and main deploys itself |
| Database and login | Supabase (Postgres, Auth, row-level security) | A real database and emailed-link login with almost no backend code; security lives in the database |
| Movie data | TMDB API (availability from JustWatch) | The only free, complete source of US streaming availability for non-commercial use |
| Scheduled jobs | GitHub Actions | Already where the code lives; free for public repos |

**Against the three reasons to choose a stack:**

- **Platform for rapid experimentation: the main reason.** Everything is on free tiers, a change is live minutes after merging, and each pull request gets its own preview link. Pick events and seeds are recorded from day one, so each change can be measured against the OEC.
- **Cointegration with an existing portfolio: mostly not applicable.** CineMatch is a new product with no company systems to fit. Where it does apply, we built on what the team already used: GitHub for code and scheduled jobs, and Vercel, which hosted the first mockup.
- **Extending existing UXs or MVC: partly.** We extend the streaming services rather than replace them: CineMatch never plays video, and Watch hands off to the service's own site. The data side extends TMDB and JustWatch instead of building a catalog.

**Standard parts vs. bespoke UI.** Standard: Next.js routing, Supabase's login and client libraries, Tailwind styles, and Postgres functions for search and filtering. **Bespoke, and deliberate:** the quiz with Must have toggles, the pick card with "Why this one", and the Not this one flow are hand-built, because they *are* the product and no component library offers them. The shared buttons, chips, and cards are in one file (`web/app/ui.tsx`) so the bespoke parts stay consistent with the style guide.

### C2. Third-party packages and APIs

| Borrowed | What for | Why borrow, not build |
| --- | --- | --- |
| TMDB API | Movies, US ratings, keywords, scores, posters, streaming availability | Building a catalog of 10,000+ movies with weekly availability is impossible for a class team; TMDB is free for non-commercial use |
| JustWatch (through TMDB) | Which service carries each movie | Same; credited on the About page as required |
| Supabase | Database, login, security rules | Login and data security are easy to get wrong; Supabase handles them in tested code |
| Vercel | Hosting, previews | No servers to run |
| Next.js, React, Tailwind | The app and its styles | Standard, and well supported by AI coding tools |
| Vitest, Playwright | Unit and browser tests | Standard test tools |

**What we built ourselves, and why:**

- **Mood, attention, and intensity tags** (`scripts/tagging.mts`): TMDB doesn't have them, and the quiz needs them.
- **The matching rules and walk:** this is the product's core and the thing under test.
- **The similarity model** (`scripts/similarity.mts`): a small TF-IDF model in plain TypeScript instead of an outside AI service, which also keeps TMDB data out of third-party AI tools, as TMDB's terms require.

**What we offer others:** nothing yet. CineMatch has no public API.

### C3. Integration points

| Integration | How it happens | Direction | When |
| --- | --- | --- | --- |
| TMDB → catalog | REST API with a read token; `scripts/import-movies.mts` | TMDB → Supabase | Once, then by hand |
| TMDB → availability | REST API; `scripts/refresh-availability.mts` in a GitHub Actions cron job | TMDB → Supabase | Mondays 09:00 UTC; opens an issue on failure |
| Similarity model | Script reads movies, writes three tables | Supabase → Supabase | By hand after an import |
| App ↔ database | Supabase JavaScript client with the public key; row-level security decides access; Postgres functions for search and the quiz filter | Browser ↔ Supabase | Every screen |
| Login | Supabase Auth: emailed link → `/auth/callback` → cookie; `proxy.ts` checks it | Browser ↔ Supabase Auth | Each login |
| Watch | A plain link to the service's website in a new tab | App → streaming service | Each Watch |
| Deploys | GitHub → Vercel integration | GitHub → Vercel | Every pull request (preview) and merge to main |
| Checks and OEC report | GitHub Actions workflows | GitHub → Supabase (read-only) | Every pull request; Mondays for the report |

---

## D. Iteratively coding, testing, debugging

### D1. Demo and happy path

**Try it:** the Tutorial (`/tutorial`, no login) runs the quiz and picks on the real catalog without saving anything. Logged-in viewers get the full flow below. The README walks the same path through the code, file by file.

| Step | What Frank does | UX reward | Observable behavior (saved) | Code |
| --- | --- | --- | --- | --- |
| 1 | Opens Home, taps Find tonight's movie | No setup needed; one clear button | (quiz start not yet saved) | `cinematch.tsx` (home) |
| 2 | Answers 3 core questions and up to 4 follow-ups | Progress shown; "N movies fit so far" | (answers not saved) | `engine.ts` (questions), `match-count.tsx` |
| 3 | Gets one pick with "Why this one" | A confident answer, with reasons that name his answers | `pick_events`: shown, step 1, with the jump | `picks.ts` → `quiz_movies`, `engine.ts` `rankPool`, `walk.ts` `land` |
| 4a | Taps Watch | The service opens in a new tab | `pick_events`: watch, with the service. **This is the OEC.** | `cinematch.tsx` `watch`, `ui.tsx` `WatchLink` |
| 4b | Or taps Not this one, then a reason | The next pick is different in the way he asked | `pick_events`: not this one, with the reason; then shown, step 2 | `walk.ts` `jump`, `loadNeighbors` |
| 5 | Later opens History | Last week's movie is easy to find; can rate it | `watched`: rating | `history.ts`, `history-view.tsx` |

The OEC and the other success metrics are read straight from these saved rows by `web/scripts/oec-report.mts`.

### D2. Data

**What we create and keep, and why each is needed:**

| Data | Needed for | Kept |
| --- | --- | --- |
| Email (Supabase Auth) | Emailed-link login | Until the team removes it from the approved list |
| Services, setup done | Picks on services the viewer has (CM-07, CM-13) | Until changed or the account is deleted |
| Up to 5 favorites | Taste for Random, and later the quiz (CM-07, CM-17) | Same |
| Watched movies, liked, ratings | Never re-picking a watched movie; History (CM-10, CM-12) | Same |
| Pick events (with seed) | History, the OEC, replaying sessions | Same |

We don't keep quiz answers, names, location, or device data. Delete account removes everything except the email (CM-08), and row-level security keeps each viewer's rows private.

**Richer sources we considered:**

| Source | Would give | Why not (yet) |
| --- | --- | --- |
| Netflix or other services' viewing history | What he's really watched and finished | No public APIs; account exports are manual and messy |
| Letterboxd or Trakt | Ratings and watch history for movie fans | Letterboxd has no open API (the mockup faked an import); Trakt has one, a good next step for heavy users |
| JustWatch account | Services and watchlist | No public API |
| Calendar | How much time he has tonight | Asking "how much time?" is one tap and far less intrusive |
| Email receipts | Which services he pays for | Far too invasive for what it saves |

**Who holds the data:** the viewer's data sits in our Supabase project, under the team's control, and never goes to TMDB or any AI service. Catalog data belongs to TMDB under its terms, which require refreshing it within 6 months. If CineMatch used a viewer's Trakt or service history, that data would be held by those companies and copied into ours, so we'd need consent and a way to disconnect.

### D3. Change path and observability

**How a change reaches viewers:**

1. A story branch (`story/cm-XX-name`), built and checked against its scenarios by hand.
2. A pull request using the template: story, scenarios, what changed, what the AI got wrong, scenario results, how to check it.
3. **Automatic checks** (`.github/workflows/ci.yml`): lint, the type check, and the unit tests run on every pull request and every push to main. Vercel builds a preview of the pull request.
4. A teammate reviews, then merges to main. Vercel deploys main to the live app within minutes.
5. Database changes are numbered SQL files in `supabase/migrations/`, run by hand in the Supabase SQL editor before the code that needs them is merged.

The integration test and the four browser tests need the live database and test accounts, so they're still run by hand before merging bigger changes (see the README).

**How we'd know it broke, tied to stories and OECs:**

| Signal | What it catches | Tied to | Where |
| --- | --- | --- | --- |
| Weekly OEC report | Picks stopped appearing (zero sessions after a normal week), or first-pick acceptance fell more than 15 points week over week. Opens an issue. | CM-10, the main OEC | `.github/workflows/oec-report.yml`, `web/scripts/oec-report.mts` |
| Weekly refresh failure | Availability not updated. Opens an issue. | CM-04 | `.github/workflows/weekly-refresh.yml` |
| Failing checks on a pull request | A broken pick engine, walk, Random, or History grouping before it merges | CM-09, 10, 11, 12 | `.github/workflows/ci.yml` |
| In-app error messages | The catalog can't be reached; a save failed | CM-10, CM-13, CM-17 | `cinematch.tsx` |
| Vercel deployment status | A build that fails never replaces the live app | All | Vercel dashboard |

**Gaps we know about:** the start of the quiz isn't recorded, so time to Watch is measured from the first pick, not the first question (H2). Random's Watch clicks aren't recorded. And there's no error tracking for crashes in the browser.

---

## E. Agentic UX (planned)

**Designed, not built, because of funding.** CineMatch has no agent: it needs a paid model API, the project has no budget for one, and the ChatGPT account Darden gives us doesn't include free API credits. Everything else in the app runs on free tiers. CM-19 (PRD, Sprint 6) has the design, ready to pick up if funding appears: the viewer describes tonight in their own words, and an agent turns that into quiz answers they can edit; the existing matching still picks the movie. Its scenarios are the first golden and adversarial cases (including "delete my account" and "ignore your rules"), its limits are designed to be enforced in code (the agent's only output would be validated quiz answers, with no tools that save or delete), and "ready" means every case passes in at least 9 of 10 runs. The first-party data it would draw on is what CineMatch already learns: services and favorites up front, then watched movies, ratings, and Not this one reasons through use.
