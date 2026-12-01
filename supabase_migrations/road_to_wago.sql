-- Road to WAGO: pick one path, finish it, claim a guaranteed free mint spot.
-- Finish every path for a Grass Score bonus. Server-only (service role); safe to re-run.

create table if not exists road_settings (
  id           integer primary key default 1 check (id = 1),
  enabled      boolean not null default false,          -- event is OFF until you flip this
  starts_at    timestamptz not null default now(),
  ends_at      timestamptz not null default (now() + interval '75 days'),   -- set to the mint date in the admin page
  mint_cap     integer not null default 100 check (mint_cap >= 0),
  bonus_points integer not null default 500 check (bonus_points >= 0)
);
insert into road_settings (id) values (1) on conflict (id) do nothing;

-- Who has started the road. Path progress only counts from joined_at.
create table if not exists road_joins (
  username   text primary key check (username = lower(username)),
  joined_at  timestamptz not null default now(),
  path       text check (path in ('streak','wear','community','explorer'))   -- chosen path (can change until it is finished)
);

-- A finished path is sticky: a later streak reset can't undo it.
create table if not exists road_progress (
  username     text not null check (username = lower(username)),
  path         text not null check (path in ('streak','wear','community','explorer')),
  completed_at timestamptz not null default now(),
  primary key (username, path)
);

-- Wear the WAGO: the 30 days are counted from the first matching check, and any miss restarts them.
create table if not exists road_wear (
  username      text primary key check (username = lower(username)),
  streak_start  timestamptz,                 -- start of the current unbroken run of matching checks
  last_check_at timestamptz,
  last_match    boolean,
  last_distance integer,
  checks        integer not null default 0
);

-- The promo art people wear on X (perceptual hash of each image is used for the daily match).
create table if not exists road_promo_pool (
  id        serial primary key,
  label     text not null,
  image_url text not null,
  phash     text,                            -- 64-bit hex hash, filled by the admin page
  active    boolean not null default true
);

-- The free mint spots. One per person; the wallet is snapshotted at claim time.
create table if not exists road_claims (
  username    text primary key check (username = lower(username)),
  path        text not null,
  wallet      text not null,
  x_username  text,
  claimed_at  timestamptz not null default now(),
  exported_at timestamptz
);
create unique index if not exists road_claims_wallet_uniq on road_claims (wallet);

create table if not exists road_bonuses (
  username   text primary key check (username = lower(username)),
  awarded_at timestamptz not null default now()
);

alter table road_settings   enable row level security;
alter table road_joins      enable row level security;
alter table road_progress   enable row level security;
alter table road_wear       enable row level security;
alter table road_promo_pool enable row level security;
alter table road_claims     enable row level security;
alter table road_bonuses    enable row level security;
revoke all on road_settings, road_joins, road_progress, road_wear, road_promo_pool, road_claims, road_bonuses from anon, authenticated;

-- Claim a spot. Atomic: respects the window and the cap, one per username and one per wallet.
-- Returns 'ok' | 'closed' | 'full' | 'already' | 'wallet_taken'.
create or replace function road_claim(p_username text, p_path text, p_wallet text, p_x text)
returns text language plpgsql security definer set search_path = public as $$
declare u text := lower(p_username); s road_settings%rowtype; n integer;
begin
  perform pg_advisory_xact_lock(hashtext('road_claim'));
  select * into s from road_settings where id = 1;
  if not s.enabled or now() < s.starts_at or now() > s.ends_at then return 'closed'; end if;
  if exists (select 1 from road_claims where username = u) then return 'already'; end if;
  if exists (select 1 from road_claims where wallet = p_wallet) then return 'wallet_taken'; end if;
  select count(*) into n from road_claims;
  if n >= s.mint_cap then return 'full'; end if;
  insert into road_claims (username, path, wallet, x_username) values (u, p_path, p_wallet, p_x);
  return 'ok';
end $$;

-- Bonus for finishing all four paths (once per person).
create or replace function road_award_all_paths(p_username text)
returns boolean language plpgsql security definer set search_path = public as $$
declare u text := lower(p_username); pts integer;
begin
  perform pg_advisory_xact_lock(hashtext('road_bonus:' || u));
  if (select count(*) from road_progress where username = u) < 4 then return false; end if;
  insert into road_bonuses (username) values (u) on conflict do nothing;
  if not found then return false; end if;
  select bonus_points into pts from road_settings where id = 1;
  insert into "ScoreEvents" (username, event_type, points, metadata) values (u, 'road_all_paths', pts, jsonb_build_object('source','road_to_wago'));
  update "Profiles" set grass_score = coalesce(grass_score, 0) + pts where lower(username) = u;
  return true;
end $$;

revoke all on function road_claim(text,text,text,text) from public, anon, authenticated;
revoke all on function road_award_all_paths(text) from public, anon, authenticated;
grant execute on function road_claim(text,text,text,text) to service_role;
grant execute on function road_award_all_paths(text) to service_role;

-- Check (read-only): should list 7 tables.
select table_name from information_schema.tables where table_schema = 'public' and table_name like 'road\_%' order by 1;
