// Daily check of the promo WAGO on X. Vercel cron (Bearer CRON_SECRET) or admin (x-admin-secret).
// Only people on the Wear path with a connected X account are looked up (one X read each, once a day).
import { timingSafeEqual } from "crypto";
import { isAdminRequest } from "../../../utils/adminApi";
import { adminClient } from "../../../utils/requireOwner";
import { getSettings, isOpen, dHash, hamming, xAppToken, bigImage, MATCH_MAX_DISTANCE } from "../../../utils/roadToWago";

function isCron(req) {
  const secret = process.env.CRON_SECRET, given = String(req.headers.authorization || "");
  if (!secret || !given.startsWith("Bearer ")) return false;
  const a = Buffer.from(given.slice(7)), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const admin = isAdminRequest(req);
  if (!admin && !isCron(req)) return res.status(401).json({ error: "Unauthorized" });
  const db = adminClient();
  const s = await getSettings(db);
  if (!isOpen(s)) return res.status(200).json({ skipped: "closed" });
  const { data: pool } = await db.from("road_promo_pool").select("phash").eq("active", true);
  const hashes = (pool || []).map((p) => p.phash).filter(Boolean);
  if (!hashes.length) return res.status(200).json({ skipped: "empty pool" });
  const { data: joins } = await db.from("road_joins").select("username").eq("path", "wear");
  const names = (joins || []).map((j) => j.username);
  if (!names.length) return res.status(200).json({ checked: 0 });
  const [{ data: xls }, { data: done }] = await Promise.all([
    db.from("x_links").select("username,x_user_id").in("username", names),
    db.from("road_progress").select("username").eq("path", "wear").in("username", names),
  ]);
  const finished = new Set((done || []).map((r) => r.username));
  const token = await xAppToken();
  if (!token) return res.status(500).json({ error: "X app token unavailable." });
  let checked = 0, matched = 0, failed = 0;
  for (const x of xls || []) {
    if (finished.has(x.username)) continue;
    try {
      const r = await fetch(`https://api.x.com/2/users/${x.x_user_id}?user.fields=profile_image_url`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) { failed++; continue; }
      const url = bigImage((await r.json())?.data?.profile_image_url);
      if (!url) { failed++; continue; }
      const img = Buffer.from(await (await fetch(url)).arrayBuffer());
      const h = await dHash(img);
      const dist = Math.min(...hashes.map((p) => hamming(h, p)));
      const ok = dist <= MATCH_MAX_DISTANCE;
      const now = new Date().toISOString();
      const { data: w } = await db.from("road_wear").select("streak_start,last_match,checks").eq("username", x.username).maybeSingle();
      // A miss restarts the clock; a match keeps (or starts) it.
      const streak_start = ok ? (w?.last_match && w?.streak_start ? w.streak_start : now) : null;
      await db.from("road_wear").upsert({ username: x.username, streak_start, last_check_at: now, last_match: ok ? now : null, last_distance: dist, checks: (w?.checks || 0) + 1 }, { onConflict: "username" });
      checked++; if (ok) matched++;
    } catch (e) { failed++; }
  }
  return res.status(200).json({ checked, matched, failed });
}
