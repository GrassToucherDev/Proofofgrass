-- Lucky Touch: bring the win odds down slightly. Safe to re-run.
-- Handles either starting point (the original 0.03 / 0.15, or the later 0.02 / 0.08).
-- Before (live, expected): legendary 0.5%, rare 1.5% (roll < 0.02), common 6%  (roll < 0.08)  =  8.0% total
-- After:                   legendary 0.5%, rare 1.0% (roll < 0.015), common 5% (roll < 0.065) =  6.5% total
-- Reward sizes unchanged (common +15, rare +50, legendary shield).

do $body$
declare r record; d text; n int := 0;
begin
  for r in select p.oid from pg_proc p where p.proname = 'lock_in_streak' and p.pronamespace = 'public'::regnamespace loop
    d := pg_get_functiondef(r.oid);
    d := regexp_replace(d, 'v_roll\s*<\s*0\.0(2|3)\M', 'v_roll < 0.015', 'g');
    d := regexp_replace(d, 'v_roll\s*<\s*0\.(08|15)\M', 'v_roll < 0.065', 'g');
    execute d;
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'lock_in_streak not found in schema public'; end if;
end $body$;

-- Check (read-only): expect new_rare = true, new_common = true, the four old_* columns = false.
select p.oid::regprocedure as function_name,
       p.prosrc ~ 'v_roll\s*<\s*0\.015\M' as new_rare,
       p.prosrc ~ 'v_roll\s*<\s*0\.065\M' as new_common,
       p.prosrc ~ 'v_roll\s*<\s*0\.02\M'  as old_rare_a,
       p.prosrc ~ 'v_roll\s*<\s*0\.03\M'  as old_rare_b,
       p.prosrc ~ 'v_roll\s*<\s*0\.08\M'  as old_common_a,
       p.prosrc ~ 'v_roll\s*<\s*0\.15\M'  as old_common_b
from pg_proc p where p.proname = 'lock_in_streak' and p.pronamespace = 'public'::regnamespace;
