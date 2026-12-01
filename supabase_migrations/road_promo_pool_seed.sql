-- Road to WAGO: the 10 promo WAGOs people may wear on X (original Sunshine skin, common traits).
-- Images live in /public/road/promo. phash is the fingerprint the daily check matches against. Safe to re-run.
delete from road_promo_pool where image_url like '/road/promo/%';
insert into road_promo_pool (label, image_url, phash) values
  ('Promo WAGO 01', '/road/promo/wago-01.png', '564a324a6a724a72'),
  ('Promo WAGO 02', '/road/promo/wago-02.png', '2c69e8cc2b06aab0'),
  ('Promo WAGO 03', '/road/promo/wago-03.png', '524c6c8e4a466a68'),
  ('Promo WAGO 04', '/road/promo/wago-04.png', '31b4bcceeaf06933'),
  ('Promo WAGO 05', '/road/promo/wago-05.png', '56527a4a6a4a6a6a'),
  ('Promo WAGO 06', '/road/promo/wago-06.png', '064d8a8e2b9668c9'),
  ('Promo WAGO 07', '/road/promo/wago-07.png', '8ce8e8ccded07133'),
  ('Promo WAGO 08', '/road/promo/wago-08.png', '2c69e8cc0b922a22'),
  ('Promo WAGO 09', '/road/promo/wago-09.png', '564e4a0a4a525a72'),
  ('Promo WAGO 10', '/road/promo/wago-10.png', '0c8e16060b332eb2');

-- Check (read-only): should list 10 active rows.
select id, label, image_url, phash, active from road_promo_pool order by id;
