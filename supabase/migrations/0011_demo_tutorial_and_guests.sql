-- Demo day: the tutorial on the real catalog, and guest accounts.
-- Run once in the Supabase SQL editor, after 0010.
--
-- The tutorial (CM-05) now picks from the real catalog without a login, so
-- logged-out visitors (anon) can run the quiz filter and read the similar-movie
-- links. Both are read-only and hold no viewer data. Movies and availability
-- were already readable by anon (0001).
--
-- Guest accounts ("Try it as a guest" on the login page) are Supabase anonymous
-- sign-ins. They use the authenticated role, so they need no grants here; turn
-- them on under Authentication -> Sign In / Providers -> Allow anonymous sign-ins.
--
-- To undo after demo day:
--   revoke execute on function public.quiz_movies(jsonb) from anon;
--   revoke select on public.movie_neighbors from anon;
--   drop policy "Tutorial visitors read neighbors" on public.movie_neighbors;

grant execute on function public.quiz_movies(jsonb) to anon;
grant select on public.movie_neighbors to anon;
create policy "Tutorial visitors read neighbors" on public.movie_neighbors for select to anon using (true);
