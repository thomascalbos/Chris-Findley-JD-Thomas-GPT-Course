// System test (CM-12): History and ratings, in Chrome as test account B, so it
// can run alongside the CM-10 test (account A) without either clearing the
// other's rows. Clears B's watched movies and pick events before and after.
// Needs migration 0010 (watched.rating).
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const email = process.env.TEST_B_EMAIL!;
const password = process.env.TEST_B_PASSWORD!;

const DUNE = "tmdb-438631"; // Dune (2021): sci-fi, 155 minutes

async function logInAsTestB(context: BrowserContext, baseURL: string) {
  const jar: { name: string; value: string }[] = [];
  const supabase = createServerClient(url, key, {
    cookies: { getAll: () => jar, setAll: (cookies) => cookies.forEach(({ name, value }) => jar.push({ name, value })) },
  });
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Couldn't log in as test account B: ${error.message}`);
  await context.addCookies(jar.map((c) => ({ ...c, url: baseURL })));
}

async function testB(): Promise<SupabaseClient> {
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return db;
}
async function clearTestB(db: SupabaseClient) {
  await db.from("watched").delete().neq("movie_id", "");
  await db.from("pick_events").delete().gt("id", 0);
}

const chip = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const next = (page: Page) => page.getByRole("button", { name: /^(Next|Next refinement|Find my movie)$/ });

test("CM-12: history and ratings", async ({ page, context, browser, baseURL }) => {
  test.setTimeout(180_000);
  const db = await testB();
  await clearTestB(db);
  // B has never done setup; mark it done so Home shows search instead of setup. Removed at the end.
  const { error: profileError } = await db.from("profiles").upsert({ services: [], setup_done_at: new Date().toISOString() });
  if (profileError) throw profileError;
  await logInAsTestB(context, baseURL!);

  const { data: pair, error } = await db.from("movies").select("id, title").order("vote_count", { ascending: false }).neq("id", DUNE).limit(2);
  if (error || !pair || pair.length < 2) throw new Error(`Need two movies: ${error?.message}`);
  const [older, newer] = pair as { id: string; title: string }[];

  await test.step("Scenario 4: a brand-new account sees Nothing here yet, with a link to the quiz", async () => {
    await page.goto("/history");
    await expect(page.getByText("Nothing here yet.")).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Find tonight's movie" }).click();
    await expect(page.getByText("What kind of night is it?")).toBeVisible();
  });

  await test.step("Scenario 1: two picks from yesterday appear newest first, with what I did with each", async () => {
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
    const at = (min: number) => new Date(yesterday.getTime() + min * 60_000).toISOString();
    const session_id = randomUUID();
    const { error: insertError } = await db.from("pick_events").insert([
      { session_id, seed: 1, step: 1, movie_id: older.id, action: "shown", created_at: at(0) },
      { session_id, seed: 1, step: 1, movie_id: older.id, action: "not_this_one", detail: "mood", created_at: at(1) },
      { session_id, seed: 1, step: 2, movie_id: newer.id, action: "shown", created_at: at(2) },
      { session_id, seed: 1, step: 2, movie_id: newer.id, action: "watch", detail: "netflix", created_at: at(3) },
    ]);
    if (insertError) throw insertError;
    await page.goto("/history");
    const titles = page.locator("main li h2");
    await expect(titles).toHaveCount(2, { timeout: 20_000 });
    await expect(titles.nth(0)).toContainText(newer.title);
    await expect(titles.nth(1)).toContainText(older.title);
    await expect(page.locator("main li").filter({ hasText: newer.title }).getByText(/Watch clicked: Netflix/)).toBeVisible();
    await expect(page.locator("main li").filter({ hasText: older.title }).getByText(/Not this one: wrong mood/)).toBeVisible();
  });

  await test.step("Scenario 2: a 4-star rating shows apart from the audience score and survives logging in again", async () => {
    const card = page.locator("main li").filter({ hasText: newer.title }).first();
    await card.getByRole("radio", { name: "4 stars" }).click();
    await expect(card.getByText("4 of 5")).toBeVisible();
    await expect(card.getByText(/^Audience score:/)).toBeVisible();
    await expect.poll(async () => (await db.from("watched").select("rating").eq("movie_id", newer.id).maybeSingle()).data?.rating).toBe(4);

    const fresh = await browser.newContext({ baseURL });
    await logInAsTestB(fresh, baseURL!);
    const again = await fresh.newPage();
    await again.goto("/history");
    const sameCard = again.locator("main li").filter({ hasText: newer.title }).first();
    await expect(sameCard.getByText("4 of 5")).toBeVisible({ timeout: 20_000 });
    await again.getByRole("button", { name: /^✓? ?Watched \(/ }).click();
    await expect(again.locator("main li").filter({ hasText: newer.title }).getByText("4 of 5")).toBeVisible();
    await fresh.close();
  });

  await test.step("Scenario 3: log Dune from search and rate it 4 stars → in Watched, never picked", async () => {
    await page.goto("/");
    await page.getByRole("searchbox", { name: "Search our catalog" }).fill("Dune");
    await page.getByRole("button", { name: /^Dune \(2021\)/ }).click();
    const details = page.getByRole("dialog");
    await details.getByRole("button", { name: "I've watched this" }).click();
    await expect(details.getByText(/In your Watched list/)).toBeVisible();
    await details.getByRole("radio", { name: "4 stars" }).click();
    await expect(details.getByText("4 of 5")).toBeVisible();
    await expect.poll(async () => (await db.from("watched").select("rating, source").eq("movie_id", DUNE).maybeSingle()).data).toEqual({ rating: 4, source: "search" });
    await details.getByRole("button", { name: "Close" }).click();

    await page.goto("/history");
    await page.getByRole("button", { name: /^✓? ?Watched \(/ }).click();
    await expect(page.locator("main li").filter({ hasText: "Dune" }).getByText("4 of 5")).toBeVisible({ timeout: 20_000 });

    // Sci-fi only, any length: answers Dune fits. It must never come up, in this session or the next.
    for (let session = 0; session < 2; session++) {
      await page.goto("/");
      await page.getByRole("button", { name: "Find tonight's movie" }).click();
      await chip(page, "Solo unwind").click();
      await next(page).click();
      await chip(page, "Sci-fi").click();
      await next(page).click();
      await chip(page, "Any length").click();
      while ((await next(page).textContent()) !== "Find my movie") {
        await next(page).click();
        await page.locator("button[aria-pressed]").last().click(); // "No preference", "Any era", and so on
      }
      await next(page).click();
      for (let i = 0; i < 3; i++) {
        await expect(page.getByRole("heading", { name: "Here's your movie" })).toBeVisible({ timeout: 20_000 });
        await page.getByRole("button", { name: "Not this one" }).click();
        await page.getByRole("button", { name: "Something else" }).click();
      }
      await expect(page.getByRole("heading", { name: "Here's your movie" })).toBeVisible({ timeout: 20_000 });
    }
    const { data: shown } = await db.from("pick_events").select("movie_id").eq("action", "shown");
    console.log(`Scenario 3: ${shown?.length} picks shown across two sessions, none of them Dune`);
    expect(shown!.length).toBeGreaterThanOrEqual(8);
    expect(shown!.some((e) => e.movie_id === DUNE)).toBe(false);
  });

  await clearTestB(db);
  await db.from("profiles").delete().not("user_id", "is", null);
});
