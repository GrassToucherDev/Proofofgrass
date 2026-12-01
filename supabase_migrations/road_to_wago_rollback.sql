-- Removes Road to WAGO completely (claims and progress are deleted). Grass Score already paid is NOT reversed.
drop function if exists road_award_all_paths(text);
drop function if exists road_claim(text,text,text,text);
drop table if exists road_bonuses, road_claims, road_promo_pool, road_wear, road_progress, road_joins, road_settings;
