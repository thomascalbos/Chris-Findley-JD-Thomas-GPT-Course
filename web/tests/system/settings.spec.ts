// System test (CM-17): editing favorites and services in Settings, in Chrome as
// test account B. Sets B's services and favorites at the start and removes
// them (and B's setup) at the end, so B is left as it was.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const email = process.env.TEST_B_EMAIL!;
const password = process.env.TEST_B_PASSWORD!;

type Film = { id: string; title: string; year: number };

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

async function setFavorites(db: SupabaseClient, films: Film[]) {
  await db.from("favorites").delete().neq("movie_id", "");
  if (films.length) {
    const { error } = await db.from("favorites").insert(films.map((f) => ({ movie_id: f.id })));
    if (error) throw error;
  }
}
const savedFavorites = async (db: SupabaseClient) =>
  ((await db.from("favorites").select("movie_id")).data ?? []).map((r) => r.movie_id).sort();
const savedServices = async (db: SupabaseClient) =>
  (((await db.from("profiles").select("services").maybeSingle()).data?.services ?? []) as string[]).sort();

async function openSettings(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { name: "Your services and favorites" })).toBeVisible({ timeout: 20_000 });
}
const service = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
async function search(page: Page, film: Film) {
  await page.getByRole("searchbox", { name: "Find a favorite" }).fill(film.title);
  return page.getByRole("button", { name: new RegExp(`^${escape(film.title)} \\(${film.year}\\)`) }).first();
}

test("CM-17: edit favorites and keep settings", async ({ page, context, browser, baseURL }) => {
  test.setTimeout(120_000);
  const db = await testB();
  const { data, error } = await db.from("movies").select("id, title, year").order("vote_count", { ascending: false }).limit(6);
  if (error || !data || data.length < 6) throw new Error(`Need six movies: ${error?.message}`);
  const films = data as Film[];

  const { error: profileError } = await db.from("profiles").upsert({ services: ["netflix", "hulu"], setup_done_at: new Date().toISOString() });
  if (profileError) throw profileError;
  await setFavorites(db, films.slice(0, 2));
  await logInAsTestB(context, baseURL!);

  await test.step("Scenario 1: swap a favorite, save, and it's still there after logging in again", async () => {
    await openSettings(page);
    await page.getByRole("button", { name: `Remove ${films[0].title}` }).click();
    await (await search(page, films[2])).click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("✓ Saved")).toBeVisible();
    expect(await savedFavorites(db)).toEqual([films[1].id, films[2].id].sort());

    const fresh = await browser.newContext({ baseURL });
    await logInAsTestB(fresh, baseURL!);
    const again = await fresh.newPage();
    await openSettings(again);
    await expect(again.getByRole("button", { name: `Remove ${films[1].title}` })).toBeVisible();
    await expect(again.getByRole("button", { name: `Remove ${films[2].title}` })).toBeVisible();
    await expect(again.getByRole("button", { name: `Remove ${films[0].title}` })).toHaveCount(0);
    await fresh.close();
  });

  await test.step("Scenario 2: swap Hulu for HBO Max, save, and it's kept after a refresh and a new session", async () => {
    await openSettings(page);
    await service(page, "Hulu").click();
    await service(page, "HBO Max").click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("✓ Saved")).toBeVisible();
    expect(await savedServices(db)).toEqual(["hbo", "netflix"]);

    await page.reload();
    await openSettings(page);
    for (const [name, on] of [["Netflix", true], ["HBO Max", true], ["Hulu", false]] as const)
      await expect(service(page, name)).toHaveAttribute("aria-pressed", String(on));

    const fresh = await browser.newContext({ baseURL });
    await logInAsTestB(fresh, baseURL!);
    const again = await fresh.newPage();
    await openSettings(again);
    await expect(service(again, "Netflix")).toHaveAttribute("aria-pressed", "true");
    await expect(service(again, "HBO Max")).toHaveAttribute("aria-pressed", "true");
    await expect(service(again, "Hulu")).toHaveAttribute("aria-pressed", "false");
    await fresh.close();
  });

  await test.step("Scenario 3: with five favorites, a sixth can't be added and nothing changes", async () => {
    await setFavorites(db, films.slice(0, 5));
    await openSettings(page);
    await expect(page.getByText("5 of 5 picked. Remove one to add a different movie.")).toBeVisible();
    await expect(await search(page, films[5])).toBeDisabled();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("✓ Saved")).toBeVisible();
    expect(await savedFavorites(db)).toEqual(films.slice(0, 5).map((f) => f.id).sort());
  });

  await setFavorites(db, []);
  await db.from("profiles").delete().not("user_id", "is", null);
});
