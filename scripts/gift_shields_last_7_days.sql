-- One-off gift: +3 Streak Shields for everyone who posted a proof in the last 7 days.
-- Run in the Supabase SQL editor. Run STEP 1 first and check the numbers, then run STEP 2 once.
-- Shields live in "UserConsumables" (quantity) and mirror into "Streaks".shield_count, same as Lucky Touch.

-- STEP 1: preview (changes nothing)
SELECT count(DISTINCT lower(username)) AS people_who_posted_last_7_days
FROM "Submissions"
WHERE created_at >= now() - interval '7 days';

-- STEP 2: apply (run ONCE; running it twice gives them 6)
WITH posters AS (
  SELECT DISTINCT ON (lower(username)) lower(username) AS username
  FROM "Submissions"
  WHERE created_at >= now() - interval '7 days'
  ORDER BY lower(username), created_at DESC
),
gift AS (
  INSERT INTO "UserConsumables" (username, consumable_type, quantity)
  SELECT username, 'shield', 3 FROM posters
  ON CONFLICT (username, consumable_type)
  DO UPDATE SET quantity = "UserConsumables".quantity + 3, updated_at = now()
  RETURNING username
),
mirror AS (
  UPDATE "Streaks" s
  SET shield_count = COALESCE(s.shield_count, 0) + 3
  FROM posters p
  WHERE lower(s.username) = lower(p.username)
  RETURNING s.username
),
log AS (
  INSERT INTO "ConsumableEvents" (username, consumable_type, event_type, quantity, metadata)
  SELECT username, 'shield', 'granted', 3, jsonb_build_object('reason', 'admin_gift_posted_last_7_days')
  FROM posters
  RETURNING username
)
SELECT (SELECT count(*) FROM gift) AS shields_granted_to, (SELECT count(*) FROM mirror) AS streak_rows_updated;
