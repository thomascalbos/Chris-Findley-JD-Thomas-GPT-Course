# CineMatch One-Pager

## Team, app, and who it's for

**Chris Marshall, JD Shannon, Findley Bowie, and Thomas Calbos** built **CineMatch**, a web app that asks a few quick questions and gives you one movie to watch tonight from the services you already pay for, with the reason it fits. It's for **Frank, the fatigued viewer**: at the end of a long day, he wants to settle on a good movie fast instead of scrolling through three streaming apps until he gives up.

## Try this

**Story:** As a fatigued viewer, I want to accept the first movie CineMatch recommends so that I can commit to a movie without browsing alternatives.

**OEC (Overall Evaluation Criterion):** First-pick acceptance rate = sessions where the viewer clicks Watch on the first pick ÷ sessions where a pick was shown. Our target: from the first question to Watch in under two minutes.

**How to try it:** Open [chris-findley-jd-thomas-gpt-course-five.vercel.app/tutorial](https://chris-findley-jd-thomas-gpt-course-five.vercel.app/tutorial) (no login needed). Answer the quiz, read the "Why this one" reason on your pick, then tap "Not this one" to see how the next pick changes.

## Where we stand

**Does the UX support the behaviors we want?** Mostly. The app gives one pick with a reason, plus "Not this one" and a random pick, which match our stories. In our own testing, the first pick was accepted in 3 of 17 sessions (18%), so it still misses too often. We haven't measured it with people outside the team yet.

**Does the code reliably work?** Partly. Lint, a type check, and 34 unit tests run automatically on every pull request. The integration test and the browser tests for the main flows need the live database, so we still run those by hand.

**How healthy is the codebase and pipeline?** Fair. Every change goes through a pull request with a template and a review, Vercel deploys from main, and GitHub Actions refreshes streaming availability every Monday. A weekly report on first-pick acceptance is scheduled too. The main weak spot is a 1,180-line main screen file that's hard to read and easy to cause merge conflicts in.

## What's next

1. **CM-19: Ask instead of the quiz (optional).** Describe tonight in your own words, such as "something funny and short, my partner's over". An agent turns that into quiz answers you can edit, and the same matching picks the movie. On hold for lack of funding: it needs a paid model API, and the ChatGPT account Darden gives us doesn't include free API credits.
2. **A usability test on the live app.** Recorded sessions with real users that measure first-pick acceptance and time to Watch, instead of Wizard-of-Oz.
3. **Browser tests on every pull request.** Unit tests already run before anything merges. Adding the browser and integration tests would mean we stop relying on manual checks.

## Repo

[github.com/thomascalbos/Chris-Findley-JD-Thomas-GPT-Course](https://github.com/thomascalbos/Chris-Findley-JD-Thomas-GPT-Course). The PRD and story tracker are in `docs/cinematch-prd.md`.
