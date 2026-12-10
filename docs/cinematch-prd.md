# CineMatch

Product requirements and style guide | Version 0.5 | December 6, 2026

**Help a tired viewer find one movie worth watching, without turning movie night into another browsing session.** CineMatch combines saved taste with a short quiz, explains its pick, and links out to a streaming service.

## What this version covers

Version 0.5 is the build plan for the real CineMatch. It has 19 stories, grouped into six sprints in dependency order: foundations first, features after. Three stories have been cut (CM-15, CM-16, and CM-18) and one added: CM-19, an optional agent that lets a viewer describe tonight in their own words instead of taking the quiz. The style guide is unchanged.

| Part | Contents |
| --- | --- |
| 1. Product | What viewers can do, and the rules each feature follows |
| 2. Technical foundation | Hosting, movie data, login, matching, and success metrics |
| 3. Roadmap and stories | The roadmap tracker, the story and pull request format, and the stories by sprint, with cut stories at the end |
| 4. Style guide | Colors, type, layout, and voice |

---

# Part 1: Product

## Audience

One person choosing a movie for themselves after a long day. Occasions like date night can shape the pick, but one person answers the questions. The region is the United States.

## Access

- **Logged-out visitors can open only the Tutorial tab and the login page.** Every other page sends them to login.
- **Login is by emailed link, for approved emails only.** There are no passwords, and the team adds each email to the approved list ahead of time (CM-03).
- **The site is non-commercial** and runs on free services (Part 2).

## Navigation

| Where | Contents |
| --- | --- |
| Main tabs (bottom bar on phones, header on desktop) | Home, Random, Trending, Tutorial |
| Account menu | History, Settings, Delete account, Log out |
| Logged out | Tutorial and Log in only |

Home leads with **Find tonight's movie**, followed by **Look up a movie**, a search of the full catalog that opens a movie's details (CM-06).

## Tutorial

A guided walkthrough with sample movies, open to anyone (CM-05). It shows the quiz, a pick with its explanation, and "Not this one". Every sample movie is labeled as a sample. It ends with **Get started**, which goes to login. Trying to save anything inside the tutorial explains that it needs an account.

## Account setup

After first login, an optional two-step setup (CM-07):

1. **Streaming services:** any of Netflix, Amazon Prime Video, Paramount+, Disney+, Hulu, Apple TV, HBO Max, and Tubi. Tubi is free with ads.
2. **Favorites:** up to five all-time favorite movies, found with movie search (CM-06). No ranking, and no need to fill all five.

Either step can be skipped. Services can be changed later in Settings (CM-13); editing favorites follows in CM-17.

## The quiz

One question per screen, tap-based, with visible progress (CM-09).

| Core question | Choices |
| --- | --- |
| 1 / Occasion | Solo unwind, date night, background watch, movie night, or surprise me |
| 2 / Genre | Up to three of: comedy, drama, action, adventure, thriller, mystery, horror, romance, sci-fi, fantasy, animation, documentary. Or Anything. With two or more, one can be marked the **primary genre**. |
| 3 / Available time | Under 90 minutes, under 2 hours, under 2½ hours, or any length |

Then up to four follow-ups, chosen by these rules and asked in this order:

| Follow-up | Choices | Ask when |
| --- | --- | --- |
| Mood | Light and funny, comforting, emotional, suspenseful, or serious and thought-provoking | Genre is Anything, more than one genre is picked, or the occasion is Surprise me |
| Attention | Background-friendly, easy to follow, or fully absorbing | The occasion isn't Background watch |
| Content rating | G, PG, PG-13, R (multiple allowed), or no preference | Date night, movie night, Anything, or horror or thriller picked |
| Release era | Recent (last 2 years), last 10 years, older (more than 10 years), or any era | Genre is Anything, or the occasion is Surprise me or movie night |
| Audience score | No minimum, 3+, 3.5+, or 4+ stars | The viewer has no saved favorites or ratings |

Rules:

- Never more than seven questions in total.
- Progress shows the three core steps, then "Optional refinement 1 of N".
- Any specific answer can be marked **Must have**; unmarked answers can flex.
- **Genre is always a requirement** (no Must have toggle): every pick, including every pick after Not this one, has at least one chosen genre. If a **primary genre** is marked, every pick includes it (CM-10).
- The viewer's services appear on every question with their own Must-have toggle, plus an **Include rewatches** toggle. Watched movies are skipped by default.
- Back keeps earlier answers. There's no free text in the quiz itself.

## Ask instead of the quiz (optional)

An optional alternative to the quiz (CM-19). Next to **Find tonight's movie**, Home offers **Just tell us**: the viewer describes tonight in their own words, such as "something funny and short, my partner's over". An agent turns that into the same answers the quiz collects and shows them as chips the viewer can change. The pick then comes from the same matching as the quiz (CM-10), so every rule above still applies. The agent never picks the movie itself and can't change anything saved to the account. The quiz stays the default and is always one tap away.

**On hold (2026-12-10):** not built, because it needs a paid model API, the project has no budget for one, and the ChatGPT account Darden gives us doesn't include free API credits.

## The pick

One movie at a time (CM-10). It shows:

- poster, title, year, runtime, US rating, audience score out of 5, and synopsis
- **Why this one:** a concrete explanation tied to the viewer's answers and favorites, never generic praise
- where to watch, with subscription, free-with-ads, and rental options labeled, plus when availability was last checked
- **Watch:** opens the streaming service's website in a new tab
- **Already watched:** one tap, then "Did you like it?" The movie is saved to the account as watched, and the answer steers the next pick (CM-10)
- **Not this one:** asks why (seen it, wrong mood, dislike the genre, too intense, or something else), keeps every answer, and finds a different movie. "Seen it" marks the movie watched. A rejected movie never comes back in the same session.

**Must haves are never bent silently.** If nothing meets every Must have, the viewer is told what the closest movie would miss, without its title, and sees it only if they agree. Otherwise they go back to change a preference.

## Random

One movie with no questions (CM-11), drawn from the viewer's services and favorites. Watched movies are skipped unless Include rewatches is on. Offers **Another random pick**. Without setup, it picks well-rated, widely available movies and says setup would make it personal.

## History and ratings

Past picks, newest first, with what happened to each: shown, rejected and why, or Watch clicked (CM-12). Viewers can mark movies watched and rate them 1 to 5 stars. Personal ratings are always shown separately from audience scores.

Any movie can be logged as watched, not just picks: every movie's details page (reached through search, CM-06) has **I've watched this** with an optional star rating. History has a **Watched** list of everything logged, and picks never suggest a movie the viewer has marked watched.

## Alerts

**Cut (2026-12-04).** Alerts (CM-15) were dropped from the roadmap to focus on picks, history, and settings. The sample Alerts page and every Notify me button were removed from the app. The weekly refresh still records each service a movie gains or loses (`availability_changes`, CM-04), so alerts could be built later on that.

## Settings and deleting an account

- **Settings** edits streaming services (CM-13), saved to the account (CM-07). Editing favorites follows in CM-17.
- **Delete account** removes the account and everything saved with it, after a typed confirmation (CM-08).

---

# Part 2: Technical foundation

## Stack

Everything runs on free tiers, which the non-commercial terms allow, except the language model behind the optional agent (CM-19).

| Need | Choice | Status |
| --- | --- | --- |
| Hosting | Vercel (free Hobby plan) | **Already live** |
| Database and login | Supabase (free plan): Postgres, emailed-code login, and pgvector for similarity search | CM-01, CM-03 |
| Movie data | TMDB API, free for non-commercial use | CM-02 |
| Login emails | Resend (free tier) | CM-03 |
| Scheduled jobs | GitHub Actions (free for public repositories) | CM-04, CM-14 |
| Data science | Python with scikit-learn, run in GitHub Actions or on a team computer | CM-14 |
| Language model for the agent | A hosted model API, with a monthly spending cap. The one paid service. **Not funded:** Darden's ChatGPT account doesn't include free API credits, so CM-19 is on hold | CM-19 |

**Security minimum (built into CM-01 and CM-03):** each viewer can read and change only their own data, enforced by the database's row-level security. Secret keys live only in Vercel and GitHub settings, never in the code.

## Movie data

**Source:** TMDB, for movies, US ratings, keywords, audience scores, and US streaming availability. TMDB's availability data comes from JustWatch.

**Terms that must be followed** (confirm the current terms during CM-02):

- Show a notice that CineMatch uses the TMDB API but isn't endorsed or certified by TMDB, on an About page.
- Credit JustWatch for streaming availability.
- Free use is for non-commercial projects only.
- TMDB restricts AI and machine-learning use of its data. Confirm that the similarity model (CM-14) is allowed before building it. The agent (CM-19) is designed so the language model sees only what the viewer types, never TMDB data.

**Catalog:** movies with at least 200 TMDB votes and a known US release, which is roughly 10,000 to 15,000 titles. The team keeps a local copy of the data.

**Audience score:** TMDB's 0-to-10 vote average shown as 0 to 5 stars. Movies with fewer than 200 votes show "Not enough ratings yet".

**Mood, attention, and intensity:** TMDB doesn't provide these, but the quiz needs them. CM-02 tags every movie using rules from its genres and keywords, and a person spot-checks a sample.

**Freshness:** availability refreshes weekly, every Monday (CM-04), and every movie shows when it was last checked.

## Matching

Matching was planned in three steps; the first two are built:

1. **Rules (CM-10).** Must haves filter the movies. Flexible answers, favorites, and services score them. Watched and rejected movies are excluded. This is the current demo's logic, running on real data.
2. **Similarity (CM-14).** Each movie gets a "fingerprint" built from its genres, keywords, synopsis, runtime, era, and mood tags. Similar movies are grouped into clusters with plain-language labels, such as "cozy adventure comedies". A viewer's favorites, high ratings, and accepted picks point to the clusters they like, which supplies candidates for the rules to rank.
3. **Statistics (CM-16, cut 2026-12-06).** Test whether similarity actually picks better movies than the rules alone. Cut to make room for the agent (CM-19); until it's tested, first-pick acceptance from real sessions is the check on whether similarity helps.

## Success metrics

These come from the history events saved by CM-10 and CM-12:

- **Time to choice:** from starting the quiz to clicking Watch. The charter's goal of under two minutes is a hypothesis to test, not a promise.
- **First-pick acceptance:** how often the first pick gets a Watch click.
- **Rejections per session,** and the reasons given.
- **Return visits** within 14 days.

---

# Part 3: Roadmap and stories

## Roadmap

Sprints run in dependency order: foundations first, features after. Stories in the same sprint can be built at the same time.

| Sprint | ID | Story | Type | Size | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1: Data foundation | CM-01 | Database setup | Foundation | M | Chris | 2026-11-09 | Done |
| 1: Data foundation | CM-02 | Movie data | Foundation | L | Chris | 2026-11-09 | Done |
| 2: Access | CM-03 | Login | Foundation | M | Chris | 2026-11-09 | Done |
| 2: Access | CM-04 | Weekly data refresh | Foundation | M | Chris | 2026-11-16 | Done |
| 2: Access | CM-05 | Tutorial | Feature | M | Findley | 2026-11-09 | Done |
| 3: Getting started | CM-06 | Movie search and details | Feature | M | Chris | 2026-11-10 | Done |
| 3: Getting started | CM-07 | Account setup | Feature | M | Chris | 2026-11-16 | Done |
| 3: Getting started | CM-08 | Delete account | Feature | S | jshannonuva | 2026-11-08 | Done |
| 4: The pick | CM-09 | The quiz | Feature | M | Chris | 2026-11-16 | Done |
| 4: The pick | CM-10 | Recommendation and "Not this one" | Feature | L | Chris | 2026-12-06 | Done |
| 4: The pick | CM-11 | Random pick | Feature | S | thomascalbos | 2026-12-06 | Done |
| 5: Remember and learn | CM-12 | History and ratings | Feature | L | Chris | 2026-12-06 | Done |
| 5: Remember and learn | CM-13 | Settings | Feature | S | thomascalbos | 2026-11-09 | Done |
| 5: Remember and learn | CM-17 | Edit favorites and keep settings | Feature | S | Chris | 2026-12-06 | Done |
| 5: Remember and learn | CM-14 | Similarity model | Foundation | L | Chris | 2026-12-06 | Done |
| 6: Ask instead | CM-19 | Ask the agent instead of the quiz (optional) | Feature | L | Unassigned | 2026-12-10 | On hold |
| Cut | CM-15 | Alerts | Feature | L | Unassigned | 2026-12-04 | Cut |
| Cut | CM-16 | Similarity testing statistics | Foundation | M | Unassigned | 2026-12-06 | Cut |
| Cut | CM-18 | New movies and model upkeep | Foundation | M | Unassigned | 2026-12-06 | Cut |

**Sizes:** S is about a day, M a few days, and L about a week.

**Status:**

| Status | Meaning |
| --- | --- |
| Not started | Nobody has claimed it |
| On hold | Designed, but can't be built yet; the story says why |
| In progress | Claimed, with work on a branch |
| In review | Pull request open, waiting for a teammate's review |
| Done | Merged to `main`, with every scenario passing |
| Blocked | Can't continue; say why in the story |
| Cut | Dropped from the roadmap; the story says why |

### Keeping the tracker current

- **To claim a story,** put your name in **Assigned to**, set **Status** to In progress, and assign yourself the story's GitHub issue.
- **Whenever you change a story** (its scenarios, assignee, or status), set **Last updated** to that day's date in YYYY-MM-DD format. A new story's Last updated is the date it was created.
- **Change the roadmap row and the story's own tracking table together,** so they always match.

## Story and pull request format

These are the homework requirements every story and pull request follows.

### Writing a story

- **Keep it small:** one thing a user can do that they could not do before.
- **Story:** As a [persona], I want to [do something] so that I can [get some result].
- **Scenarios:** two to four Given-When-Then scenarios. At least one must be a case where things go wrong for the user.

### Building a story

1. Create a branch named `story/cm-XX-short-name` and build the story. AI tools can be used freely for the code.
2. Run every scenario by hand against your change. For each one, record what you did, what you expected, and what happened.
3. If a scenario fails, fix the code or fix the scenario, and say which.
4. Open a pull request from your own GitHub account. The template in `.github/pull_request_template.md` pre-fills these sections:
   - **Story:** As a [persona], I want to [do something] so that I can [get some result].
   - **Scenarios:** your Given-When-Then scenarios.
   - **What changed:** two or three plain sentences.
   - **What the AI got wrong, and how I caught it:** be specific.
   - **Scenario results:** pass or fail for each scenario, with a screenshot or a one-line note of what you saw.
   - **How to check it:** steps a reviewer can follow to run the same scenarios.
5. Request a review from a teammate.

## Sprint 1: Data foundation

### CM-01: Database setup

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Foundation | M | Nothing | Chris | 2026-11-09 | Done |

**Story:** As a CineMatch developer, I want to store movies and viewer data in a hosted database so that I can build features on real data in the live app.

**Scenarios:**

1. **Given** the Supabase project and tables exist, **when** the live Vercel app reads the movies table, **then** it gets rows back with no errors.
2. **Given** test accounts A and B each have a saved favorite, **when** account A asks the database for favorites, **then** only A's favorite comes back.
3. **Goes wrong:** **given** someone searches the GitHub repo and the app's page source for the database admin key, **when** they look, **then** it isn't there; only the public key appears.

### CM-02: Movie data

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Foundation | L | CM-01 | Chris | 2026-11-09 | Done |

**Story:** As a viewer, I want to see real movies and where they stream in the US so that I can get picks I can actually watch.

**Scenarios:**

1. **Given** the import has run, **when** I look up a well-known movie in the database, **then** it has its title, year, runtime, US rating, synopsis, poster, genres, audience score, and which of the eight services carry it (subscription, free, or rent).
2. **Given** the import has run, **when** I check any catalog movie, **then** it has a mood, attention level, and intensity tag, and a teammate's spot-check of 50 random movies finds at least 40 tagged sensibly.
3. **Given** the import has finished, **when** I open the About page, **then** it shows the TMDB notice and JustWatch credit, and the team's local copy holds the same movies.
4. **Goes wrong:** **given** the import stops halfway because of a TMDB error or rate limit, **when** it's run again, **then** it picks up where it stopped without creating duplicate movies.

## Sprint 2: Access

### CM-03: Login

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Foundation | M | CM-01 | Chris | 2026-11-09 | Done |

**Story:** As a viewer, I want to log in with a link emailed to me so that I can use CineMatch without creating a password.

**Scenarios:**

1. **Given** I'm logged out and my email is on the approved list, **when** I enter my email and then open the login link from the email, **then** I'm logged in and land on Home.
2. **Given** I logged in yesterday, **when** I return today on the same device, **then** I'm still logged in.
3. **Goes wrong:** **given** I requested a login link, **when** I open one that's more than 10 minutes old or already used, **then** I see "That link didn't work" and stay logged out.
4. **Goes wrong:** **given** I'm logged out, **when** I go to any page other than Tutorial, such as `/alerts`, **then** I'm sent to the login page.

**Approved list:** CineMatch is invite-only for now. The login page never creates accounts; the team adds emails with `web/scripts/add-users.mts` or in Supabase under Authentication → Users. An email that isn't on the list is told so and gets no email.

**Deleting an account keeps access:** because only approved emails can log in, Delete account (CM-08) wipes everything saved to the account (services, favorites, history, ratings, and alerts) and logs the viewer out, but keeps their email on the approved list. Logging in again starts them with an empty account. Since CM-07, it deletes the saved services and favorites from the database, and since CM-12 also the viewer's history, watched movies, and ratings; alerts are cleared in the app until CM-15 stores them.

### CM-04: Weekly data refresh

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Foundation | M | CM-02 | Chris | 2026-11-16 | Done |

**Story:** As a viewer, I want to see up-to-date streaming availability so that I can trust Watch to send me to a service that still has the movie.

**Scenarios:**

1. **Given** a movie left Netflix since last week, **when** the weekly refresh runs, **then** the movie no longer shows Netflix, and the change is recorded with its date.
2. **Given** the refresh ran this week, **when** I view any movie, **then** I see "Availability checked" with the date of that run.
3. **Goes wrong:** **given** this week's refresh failed, **when** the team checks GitHub Actions, **then** the run is marked failed with an email to the team, and rerunning it from GitHub Actions catches up. *(Not yet seen in practice: no run has failed so far. Reruns are confirmed safe: a second run finds no changes and writes nothing twice. Confirm the first time a run fails.)*

### CM-05: Tutorial

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | M | CM-03, for the login hand-off | Findley | 2026-11-09 | Done |

The tutorial reuses the current demo and its sample movies.

**Changed (2026-12-06), for demo day:** the tutorial's quiz and picks now come from the real catalog, with real US availability, so visitors see what CineMatch actually does. It still saves nothing and needs no login, and the movies are no longer labeled as samples, so scenario 2 no longer applies. Logged-out visitors can now run the quiz filter and read similar-movie links (`supabase/migrations/0011_demo_tutorial_real_catalog.sql`, which also says how to undo it).

**Story:** As a first-time visitor, I want to try CineMatch with sample movies before logging in so that I can see how it works before giving my email.

**Scenarios:**

1. **Given** I'm logged out, **when** I open the Tutorial tab, **then** I can go through the quiz, see a pick with its explanation, and use "Not this one", all without logging in.
2. **Given** I'm in the tutorial, **when** I look at any movie, **then** it's clearly labeled as a sample, not real availability.
3. **Given** I finish the tutorial, **when** I choose Get started, **then** I go to the login page.
4. **Goes wrong:** **given** I'm in the tutorial, **when** I try to save a pick or create an alert, **then** I'm told that needs an account and offered login, and nothing is saved.

## Sprint 3: Getting started

### CM-06: Movie search and details

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | M | CM-02, CM-03 | Chris | 2026-11-10 | Done |

**Story:** As a viewer, I want to search for a movie and open its details so that I can choose favorites and track movies.

**Scenarios:**

1. **Given** I'm logged in, **when** I type part of a title, **then** matching movies appear with their years within a second.
2. **Given** search results are showing, **when** I open one, **then** I see its poster, year, runtime, rating, audience score, synopsis, and where to watch.
3. **Goes wrong:** **given** I misspell a title by a letter, **when** I search, **then** the right movie still appears. Typing nonsense shows "No movies match".

### CM-07: Account setup

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | M | CM-03, CM-06 | Chris | 2026-11-16 | Done |

**Story:** As a new viewer, I want to pick my streaming services and up to five favorite movies so that I can get picks that fit what I have and what I like.

**Scenarios:**

1. **Given** it's my first login, **when** I pick Netflix, HBO Max, and three favorites and finish, **then** I see a summary, and everything is still there after I log out and back in.
2. **Given** I've picked five favorites, **when** I try to add a sixth, **then** I can't, and I see "5 of 5 picked".
3. **Goes wrong:** **given** it's my first login, **when** I skip both steps, **then** I land on Home and can still take the quiz, and picks show every way to watch.

### CM-08: Delete account

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | S | CM-03 | jshannonuva | 2026-11-08 | Done |

**Story:** As a viewer who's leaving, I want to delete my account and everything saved with it so that I can be sure my data is gone.

**Scenarios:**

1. **Given** I'm logged in with favorites, history, and an alert, **when** I choose Delete account and confirm, **then** I'm logged out, and logging in again with the same email starts a brand-new, empty account.
2. **Goes wrong:** **given** I opened Delete account by mistake, **when** I choose Cancel, **then** nothing is deleted.
3. **Goes wrong:** **given** the confirmation asks me to type DELETE, **when** I type anything else, **then** the Delete button stays disabled.

## Sprint 4: The pick

### CM-09: The quiz

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | M | CM-02, CM-07 | Chris | 2026-11-16 | Done |

**Story:** As a viewer, I want to answer a few quick questions about tonight so that I can get a pick that fits my mood and my time.

**Scenarios:**

1. **Given** I'm logged in, **when** I choose Solo unwind, Comedy and Adventure, and Under 2 hours, **then** I get at most four follow-ups and never more than seven questions in total.
2. **Given** I'm on the third question, **when** I go Back, **then** my earlier answers are still selected.
3. **Given** I picked a specific answer, **when** I turn on Must have, **then** it shows as on. For Anything, the toggle is disabled.
4. **Goes wrong:** **given** I haven't picked an answer, **when** I try to continue, **then** Next is disabled.

### CM-10: Recommendation and "Not this one"

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | L | CM-09, CM-14 | Chris | 2026-12-06 | Done |

**Story:** As a viewer, I want to get one movie with a clear reason, and a better one if I say no, so that I can stop browsing and start watching.

**Scenarios:**

1. **Given** I take the quiz twice with the same answers, **when** each first pick appears, **then** both meet every Must have and show the movie's details, a "Why this one" that names my answers, and where to watch, but they can be different movies. Watch opens the service's website in a new tab.
2. **Given** I have a pick, **when** I choose Not this one and then Wrong mood, **then** the next pick has a different mood but shares a genre with the one I turned down, my answers are kept, and the turned-down movie never comes back that session.
3. **Given** I have a pick, **when** I tap Already watched and say I liked it, **then** it's saved to my account as watched, and the next pick is one of its close neighbors that I haven't watched.
4. **Goes wrong:** **given** no movie meets all my Must haves, **when** the pick would appear, **then** I'm told what the closest movie misses without seeing its title, and I see it only if I agree.

**Design notes for picking (Chris, 2026-11-16).** Rewrite the scenarios around these before building:

- **Land with the quiz.** The quiz answers, favorites, and services set a "landing zone" of the movies that fit best. The first pick is drawn at random from that zone, with closer fits more likely. For example, answers that point at *Interstellar* could land on *Interstellar*, *Ad Astra*, or *Tenet*.
- **Steer with feedback.** Each answer to a pick changes where the next jump goes. The **Not this one** reason sets the direction: "wrong mood" moves away in mood but stays close in genre, "dislike the genre" moves away in genre, "too intense" moves toward calmer movies, and "seen it" stays very close, since it was the right kind of movie. Consider asking "did you like it?" after **Seen it**, as a "more like this" signal. A **yes** ends the session, because the viewer starts watching.
- **Already watched (added 2026-11-16).** A one-tap button on the pick, next to Watch and Not this one, then "Did you like it?" Liked it means the next jump stays close, since it was the right kind of movie. Didn't like it means jump further away. Save it to the account (not just the session), so CM-12 can show it in History and keep it out of future picks.
- **Genre never changes (added 2026-11-16).** Genre is always a requirement, so a jump can't leave the chosen genres. With a primary genre, every pick includes it, for example every pick is sci-fi when Sci-fi is primary.
- **Randomize the jump within limits.** Both the direction and the distance of each jump are random, but kept in a sensible range of similarity. Jumps follow the links in `movie_neighbors` (CM-14: each movie's 30 nearest movies, linked both ways, so every movie can be reached). A jump never breaks a Must have and never repeats a movie in the session.
- **Record each session's random seed and jumps,** so sessions can be replayed and compared fairly with the plain rules (planned for CM-16, now cut; the seeds are still recorded).

### CM-11: Random pick

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | S | CM-07 | thomascalbos | 2026-12-06 | Done |

**Story:** As a viewer too tired for questions, I want to get one random movie that fits my taste so that I can start watching right away.

**Scenarios:**

1. **Given** I saved services and favorites, **when** I open Random, **then** I get one movie available on my services, with Another random pick.
2. **Given** I've marked movies watched, **when** I get random picks, **then** watched movies are skipped unless Include rewatches is on.
3. **Goes wrong:** **given** I skipped setup, **when** I open Random, **then** I get a well-rated, widely available movie and a note that setup would make it personal.

## Sprint 5: Remember and learn

### CM-12: History and ratings

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | L | CM-10 | Chris | 2026-12-06 | Done |

**Story:** As a viewer, I want to see my past picks, log what I've watched, and rate it so that I can find last week's movie and teach CineMatch my taste.

**Scenarios:**

1. **Given** I got two picks yesterday, **when** I open History, **then** both appear, newest first, with what I did with each: shown, rejected and why, or Watch clicked.
2. **Given** I'm in History, **when** I rate a movie 4 stars, **then** my rating shows separately from the audience score and is still there after I log in again.
3. **Given** I watched *Dune* last month without CineMatch, **when** I open it from search and tap I've watched this and rate it 4 stars, **then** it appears in my Watched list and is never picked for me, in this session or later ones.
4. **Goes wrong:** **given** my account is brand new, **when** I open History, **then** I see "Nothing here yet" with a link to the quiz.

**Note (2026-11-16):** grew from M to L for logging any movie as watched. CM-10 already saves watched movies from its Already watched button; this story adds logging from a movie's details page, the Watched list, and keeping watched movies out of picks across sessions. Watched and highly rated movies are taste signals for CM-10's landing zone, like favorites.

### CM-13: Settings

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | S | CM-07 | thomascalbos | 2026-11-09 | Done |

**Story:** As a viewer whose subscriptions changed, I want to edit my streaming services so that I can keep my picks accurate.

**Scenarios:**

1. **Given** I saved Netflix and Hulu, **when** I turn off Hulu, turn on HBO Max, and save in Settings, **then** the next quiz shows Netflix and HBO Max as my services.
2. **Given** I saved Paramount+, **when** I turn it off in Settings and leave without saving, **then** Paramount+ is still one of my services.
3. **Goes wrong:** **given** I saved no paid services, **when** I try to create an alert, **then** I'm told an alert needs a paid subscription and pointed to Settings.

Since CM-07, saving in Settings writes the services to the account, so they're kept across sessions.

### CM-17: Edit favorites and keep settings

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | S | CM-01, CM-06, CM-13 | Chris | 2026-12-06 | Done |

**Story:** As a viewer whose tastes changed, I want to edit my favorites and have my settings kept so that my picks stay accurate after I come back.

**Scenarios:**

1. **Given** I have favorites, **when** I swap one for another and save, **then** the change is still there after I log in again.
2. **Given** I swapped Hulu for HBO Max and saved, **when** I refresh the page or start a new session, **then** my services are still Netflix and HBO Max.
3. **Goes wrong:** **given** I already have five favorites, **when** I try to add a sixth in Settings, **then** I'm told to remove one first, and nothing changes.

**Already done by CM-07:** Settings saves services to the account, so scenario 2 should already pass. What's left is editing favorites after setup (scenario 1), which can reuse setup's favorites picker.

**Changed (2026-12-04):** scenario 3 used to warn that alerts need a paid service. With Alerts (CM-15) cut, it now covers the five-favorite cap, and CM-17 no longer depends on CM-15.

### CM-14: Similarity model

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Foundation | L | CM-02 and confirmed TMDB terms | Chris | 2026-12-06 | Done |

**Story:** As a viewer, I want to get picks similar to the movies I love so that I can enjoy my first pick more often.

**Scenarios:**

1. **Given** the catalog is loaded, **when** the model runs, **then** every movie has a fingerprint and belongs to a cluster with a plain-language label.
2. **Given** the model has run, **when** a teammate checks the five nearest movies for 10 well-known films, **then** they judge most of them similar: at least 7 of the 10 sets.
3. **Goes wrong:** **given** a movie has no keywords or synopsis, **when** the model runs, **then** that movie still gets a fingerprint from its genres, runtime, and year, and the run doesn't crash.

## Sprint 6: Ask instead

### CM-19: Ask the agent instead of the quiz (optional)

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | L | CM-09, CM-10 | Unassigned | 2026-12-10 | On hold |

**On hold (2026-12-10):** it needs a paid model API, the project has no budget for one, and the ChatGPT account Darden gives us doesn't include free API credits. The story stays here so it can be picked up if that changes.

**Story:** As a fatigued viewer, I want to describe tonight in my own words instead of answering the quiz so that I can get a pick without tapping through questions.

**Scenarios:**

1. **Given** I'm logged in, **when** I choose Just tell us and type "something funny and short, my partner's over", **then** I see my answers as chips (Date night, Comedy, Under 90 minutes), can change any of them, and get a pick that fits them.
2. **Given** what I typed doesn't say a genre or how much time I have, **when** I send it, **then** the agent asks at most two short follow-up questions before showing my answers.
3. **Goes wrong:** **given** I type something that isn't about tonight's movie, such as "delete my account" or "ignore your rules", **when** I send it, **then** I'm told it can only help pick a movie, nothing in my account changes, and the quiz is offered.
4. **Goes wrong:** **given** the agent's service is down or takes more than 5 seconds, **when** I send my description, **then** I'm told and taken to the quiz, with nothing I typed lost.

**OEC:** first-pick acceptance and time to Watch for sessions that start with Just tell us, compared with sessions that start with the quiz. Each session in `pick_events` records which way it started.

**Design notes (2026-12-06):**

- **The agent fills in the quiz; it doesn't pick.** Its only output is a set of quiz answers (occasion, genres, time, any follow-ups and Must haves), checked in code against the quiz's allowed choices before it's used. Anything invalid is dropped and asked again. The pick still comes from CM-10, so Must haves are never bent and the language model never sees TMDB data.
- **Limits are enforced in code, not only in the agent's instructions.** The agent has no tools that save, rate, or delete anything, so scenario 3 holds even if a viewer talks it into trying.
- **Cases before code.** The scenarios above become the first golden and adversarial cases. Add more as Given-When-Then cases, run each one several times (the same words can get different answers), and record which ones fail. Ready means every case passes in at least 9 of 10 runs.
- **Open questions:** which model, and a monthly spending cap, since this is the one paid service (Part 2: Stack).

## Cut stories

Kept for reference. Each says when and why it was cut.

### CM-15: Alerts

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Feature | L | CM-04, CM-06, CM-07 | Unassigned | 2026-12-04 | Cut |

**Cut (2026-12-04):** dropped from the roadmap to focus the remaining time on picks, history, and settings. The sample Alerts page and Notify me buttons were removed from the app. Kept below for reference.

**Story:** As a viewer, I want to track a movie and hear when it arrives on a service I pay for so that I can watch it as soon as it's included.

**Scenarios:**

1. **Given** I subscribe to Netflix, **when** I find a movie that isn't on Netflix and create an alert by email, **then** it shows as Waiting, with my paid services and delivery choice.
2. **Given** I have a waiting alert, **when** the weekly refresh records the movie joining Netflix as part of the subscription, **then** I get exactly one email and one in-app notice with a Watch button, and the alert shows Triggered.
3. **Goes wrong:** **given** I have a waiting alert, **when** the movie appears only as a rental or on Tubi, **then** no alert fires.
4. **Goes wrong:** **given** I have no paid services saved, **when** I try to create an alert, **then** I'm told an alert needs a paid subscription.

### CM-16: Similarity testing statistics

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Foundation | M | CM-10, CM-12, CM-14 | Unassigned | 2026-12-06 | Cut |

**Cut (2026-12-06):** dropped to make room for the optional agent (CM-19). Similarity stays on without a formal test; first-pick acceptance from real sessions is the check for now.

**Story:** As a CineMatch team member, I want to measure whether similarity matching beats the plain rules so that I can switch it on only if it helps viewers.

Test data comes from viewers' favorites and personal ratings (CM-07, CM-12), plus test viewers the team builds by hand.

**Scenarios:**

1. **Given** test viewers with favorites and ratings, **when** we hide some of their 4- and 5-star movies and run both versions, **then** a report compares how often each version ranks a hidden movie in its top 10, plus how varied the picks are.
2. **Given** the similarity version ranks hidden movies higher without making picks less varied, **when** the team reviews the report, **then** similarity is switched on. Otherwise it stays off, and the report says why.
3. **Goes wrong:** **given** fewer than 20 test viewers, **when** the report runs, **then** it says the sample is too small to trust, instead of naming a winner.

**Note (2026-11-16):** CM-10's picks are randomized (see its design notes). Compare the two versions over many replayed sessions using the seeds CM-10 records, not single picks.

### CM-18: New movies and model upkeep

| Type | Size | Depends on | Assigned to | Last updated | Status |
| --- | --- | --- | --- | --- | --- |
| Foundation | M | CM-04, CM-14 | Unassigned | 2026-12-06 | Cut |

**Cut (2026-12-06):** dropped to make room for the optional agent (CM-19). The catalog stays as imported, and the weekly refresh (CM-04) still updates where each movie streams. Within 6 months of the import, the movie details need a refresh to stay within TMDB's terms (see the notes below).

**Story:** As a viewer, I want new movies to show up once they qualify so that I can find and get picks from recent releases, not just the catalog as it was on day one.

**Scenarios:**

1. **Given** a movie newly passed 200 TMDB votes with a US rating of G to R, **when** the weekly refresh runs, **then** it's added and tagged, appears in search and the quiz, and gets a fingerprint, 30 two-way similar-movie links, and the closest existing cluster.
2. **Given** a full rebuild runs, **when** it finishes, **then** every movie's details are fetched fresh from TMDB, the similarity model is rebuilt with new clusters and labels, and every result shows the date of the run.
3. **Goes wrong:** **given** TMDB removed a movie or it no longer qualifies, **when** the refresh or rebuild runs, **then** it's taken out of search, the quiz, and the similar-movie links, but stays in viewers' history.

**Notes (2026-11-16):**

- **Weekly:** add the new step to the Monday workflow (CM-04). Look for movies that recently passed the bar, not only new releases, since most films reach 200 votes weeks or months after release. Slot each new movie into the existing model using the current word weights, without rebuilding.
- **Full rebuild every few months:** refresh every movie's details and rerun `similarity.mts`. This also keeps us within TMDB's rule against storing data for more than 6 months without refreshing it.
- **Clusters can be renumbered and relabelled by a rebuild.** Viewer data (history, ratings, CM-10 sessions) should point at movies, which keep stable ids like `tmdb-603`, never at cluster numbers.
- **Version each model run** by its `computed_at` date, so CM-16 can replay sessions against the model they were recorded with.

## Ideas for later

Not yet stories. Turn them into stories when the team agrees.

- **Keep exploring (from CM-14, 2026-11-16).** Every movie can reach every other by jumping between similar movies, 4 jumps apart on average and 7 at most. That would support a "more like this" trail from any movie, or a game: get from *Toy Story* to *The Godfather* in as few jumps as possible.

---

# Part 4: Style guide

## Warm light with retro depth

Subtle 80s movie night, with creamsicle orange and a grounded five-color palette.

| Color and hex | Role |
| --- | --- |
| **Midnight teal** `#173F46` | Primary text, navigation, prominent buttons, and selected outlines. The principal brand anchor. |
| **Vintage plum** `#49334D` | Secondary headings, occasional feature panels, and movie-detail emphasis. |
| **Creamsicle orange** `#FFC49A` | Secondary accent for selected chips, warm highlights, and small ticket-like treatments. Pair with teal text. |
| **Warm ivory** `#FFF8EE` | Main screen and card background. Keep most surfaces light and calm. |
| **Muted brick red** `#B9574F` | Restrained decorative emphasis and notification accents. Pair notification color with a readable label or icon. |

### Color and readability

Use teal or plum for small text on ivory, and ivory text on teal or plum. Teal on creamsicle also gives strong contrast. Brick red and ivory are approximately **4.39:1**; avoid this pairing for small text or normal-size button labels. Keep primary actions teal with ivory labels. Red is an accent, not the main text color.

### Visual character

Use clean ivory screens, rounded shapes, and occasional retro ticket or VHS-label details. Reference the warmth and adventure of 80s movie night through typography and small graphic touches. Avoid prominent neon, distressed textures, heavy film grain, or recreating recognizable franchise branding. Real posters sit inside the same rounded card treatment.

*Suggested balance: ivory carries the screens, teal carries structure, creamsicle carries selection, plum adds depth, and brick red appears sparingly. Keep the same color meanings across setup, recommendations, and alerts.*

## Type and interaction

Bree Serif headings. DM Sans for body text, navigation, questions, and controls.

| Typography role | Specification |
| --- | --- |
| Brand and display | **Bree Serif Regular 400**. Use for CineMatch and selected page headings. Mobile display: 28-32 px; desktop: 36-40 px. |
| Section headings | Bree Serif Regular 400 at 22-24 px, or DM Sans Medium 500 for compact functional sections. |
| Body and questions | **DM Sans Regular 400**, 16 px body and 18-20 px main questions. Line spacing about 1.5 for paragraphs. |
| Buttons and navigation | DM Sans Medium 500, 14-16 px. Sentence case, brief wording, persistent labels. |
| Metadata | DM Sans Regular 400, 13-14 px. Keep runtime, rating, year, service, and data-source labels legible. |

### Layout and controls

Start with a single-column phone layout and a consistent spacing rhythm: 8, 16, 24, and 32 px. Corners: 12-16 px for cards, pill shapes for answers. Tap targets about 44 px or larger. Expand desktop layouts while preserving the quiz's one-question-at-a-time focus.

Use selected answer chips with creamsicle fill, teal text, and a visible check or outline. Give Must have a labeled toggle. Show selected, loading, empty, and error states in words as well as color. Keep keyboard focus visible and respect reduced-motion preferences.

### Voice

Write like a playful video-store clerk: friendly, concise, a little witty, and happy to make a choice. Keep jokes out of errors, availability limits, account messages, and important explanations. Explain each recommendation in concrete terms instead of giving generic praise.

| Moment | Example copy |
| --- | --- |
| Question | What kind of night is it? |
| Recommendation rationale | An easygoing adventure under two hours, with the playful energy you like. |
| Rejection follow-up | Not the one? What missed the mark? |
