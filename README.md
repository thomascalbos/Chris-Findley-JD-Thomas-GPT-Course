# CineMatch

**One movie for tonight, not another night of scrolling.** CineMatch asks a few quick questions and gives a tired viewer one movie to watch tonight from the streaming services they already pay for, with the reason it fits.

Built by Chris Marshall, JD Shannon, Findley Bowie, and Thomas Calbos for Coding with GPT (GBUS 8633).

| | |
| --- | --- |
| **Live app** | [chris-findley-jd-thomas-gpt-course-five.vercel.app](https://chris-findley-jd-thomas-gpt-course-five.vercel.app) (invite-only login) |
| **Try it without an account** | [/tutorial](https://chris-findley-jd-thomas-gpt-course-five.vercel.app/tutorial): the quiz and picks on the real catalog, nothing saved |
| **Product requirements and story tracker** | [`docs/cinematch-prd.md`](docs/cinematch-prd.md) |
| **Design notes** (hypotheses, persona, architecture, data, stack) | [`docs/design-notes.md`](docs/design-notes.md) |
| **One-pager** | [`docs/one-pager.md`](docs/one-pager.md) |

## The happy path, through the code

How one pick works, story by story. The design notes (section D1) add what each step records for the OEC, first-pick acceptance.

1. **Log in** (CM-03). `web/app/login/login-form.tsx` sends an emailed link through Supabase Auth; `web/app/auth/callback/route.ts` finishes it. `web/proxy.ts` sends logged-out visitors to login, except the Tutorial and About.
2. **Setup** (CM-07). Services and up to five favorites, found with movie search (`web/app/movie-search.tsx`, the `search_movies` database function). Saved by `web/app/account.ts`; loaded on each visit by `getViewer` in `web/lib/supabase-server.ts`.
3. **The quiz** (CM-09). Questions and follow-up rules are in `web/app/engine.ts` (`QUESTIONS`, `followUps`); the screens are in `web/app/cinematch.tsx`. Under each question, `web/app/match-count.tsx` shows how many movies still fit, using the `quiz_movies` database function and the filter built in `web/app/quiz-filter.ts`.
4. **The pick** (CM-10). `startPicks` in `cinematch.tsx` loads every movie that meets the Must haves (`loadPool` in `web/app/picks.ts`), scores them (`rankPool` in `engine.ts`), and draws one of the best fits (`land` in `web/app/walk.ts`). "Why this one" comes from `rationale` in `engine.ts`. The card is `MovieCard` and `WatchLink` in `web/app/ui.tsx`.
5. **Watch, or Not this one** (CM-10). Watch opens the service's site and records a `watch` event (`logPick` in `picks.ts`). Not this one records the reason, then `jump` in `walk.ts` picks among the movie's similar movies (`movie_neighbors`, built by CM-14's `web/scripts/similarity.mts`).
6. **History** (CM-12). `web/app/history.ts` and `history-view.tsx`: past picks from `pick_events`, the Watched list, and ratings.

Other stories: Random (CM-11) is `web/app/random.ts`; Settings (CM-13, CM-17) and Delete account (CM-08) are in `cinematch.tsx` and `account.ts`.

## Repository map

```
docs/                    PRD and story tracker, design notes, one-pager
supabase/migrations/     the database, one numbered SQL file per change (run in order)
web/app/                 the Next.js app: screens, pick engine, data access
web/lib/                 Supabase clients, and the OEC math (oec.ts)
web/scripts/             catalog import, weekly refresh, similarity model, checks, OEC report
web/tests/               unit/ (Vitest), integration/ (live database), system/ (Playwright browser tests)
.github/workflows/       checks on every pull request, weekly availability refresh, weekly OEC report
.github/                 pull request and story templates
```

## Running it locally

From `web/`, with Node 24:

```bash
npm install
# create web/.env.local with the values below (ask a teammate)
npm run dev                  # http://localhost:3000
```

`web/.env.local` needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for the app. Scripts that change data also need `SUPABASE_SECRET_KEY` and `TMDB_READ_TOKEN`; the integration and browser tests need `TEST_A_EMAIL`, `TEST_A_PASSWORD`, `TEST_B_EMAIL`, and `TEST_B_PASSWORD`. Never commit `.env.local`.

## Tests

| Command (from `web/`) | What it runs | Where it runs |
| --- | --- | --- |
| `npm run lint` | ESLint | Every pull request (`.github/workflows/ci.yml`) |
| `npm run test:unit` | Unit tests: pick engine, walk, Random, History, OEC math | Every pull request |
| `npm run test:integration` | The quiz filter against the live database, as test account A | By hand |
| `npm run test:system` | Playwright browser tests: quiz, pick, Settings, History | By hand, before merging bigger changes |

Story-specific checks are in `web/scripts/check-*.mts`; each says how to run it.

## How a change reaches viewers

1. Branch `story/cm-XX-short-name`, build the story, and run its scenarios by hand (PRD, "Story and pull request format").
2. Open a pull request; the template asks for the story, scenarios, what the AI got wrong, and results. **Checks** run lint, the type check, and unit tests.
3. A teammate reviews and merges. Vercel deploys `main` to the live app.
4. Database changes: run the new file in `supabase/migrations/` in the Supabase SQL editor before merging the code that needs it.

## Knowing when it breaks

- **Weekly OEC report** (`.github/workflows/oec-report.yml`, Mondays): first-pick acceptance, time to Watch, rejections, return visits. Opens an issue if picks stop appearing or acceptance drops sharply. Run it any time: `node --env-file=.env.local scripts/oec-report.mts`.
- **Weekly availability refresh** (`.github/workflows/weekly-refresh.yml`, Mondays): opens an issue if it fails.
- **Checks** on every pull request.

## Data and credits

Movie data comes from [TMDB](https://www.themoviedb.org); this product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability is from [JustWatch](https://www.justwatch.com).
