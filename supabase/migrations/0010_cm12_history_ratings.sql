-- CM-12: History and ratings
-- Run once in the Supabase SQL editor, after 0009.
--
-- A viewer's own star rating lives on their watched row: rating a movie means
-- they've seen it, so it also keeps the movie out of their picks. It's always
-- shown separately from the audience score (movies.score).
--
-- History itself needs nothing new: past picks come from pick_events (CM-10),
-- and the Watched list from watched. Row-level security from 0009 already
-- limits both to the viewer's own rows, including updating a rating, and
-- Delete account (CM-08) already removes them.

alter table public.watched
  add column rating smallint check (rating between 1 and 5); -- null = not rated
