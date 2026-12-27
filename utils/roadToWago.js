// Road to WAGO: path rules, progress from real data, and the X profile-picture match.
// Every number is read from the database on the server; the browser never reports progress.
import sharp from "sharp";

export const PATHS = {
  streak:    { label: "Streak",         blurb: "Build a new 30 day streak, starting from the day you join.",                                          target: 30 },
  wear:      { label: "Wear the WAGO",  blurb: "Wear the promo WAGO as your X profile picture for 30 days.",       target: 30 },
  community: { label: "Community",      blurb: "Get 3 friends to reach day 10 on Proof of Grass, and be in a Grove.",      target: 3  },
  explorer:  { label: "Explorer",       blurb: "Log 20 Field Guide finds and post on 14 different days.",          target: 20 },
};
export const PATH_KEYS = Object.keys(PATHS);
export const WEAR_DAYS = 30;
export const MATCH_MAX_DISTANCE = 12;   // of 64 bits; same picture re-encoded by X lands well under this
const DAY = 86400000;

// 64 bit difference hash as 16 hex chars.
export async function dHash(buf) {
  const px = await sharp(buf).grayscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
  let bits = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += px[y * 9 + x] > px[y * 9 + x + 1] ? "1" : "0";
  let hex = ""; for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
  return hex;
}
export function hamming(a, b) {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i++) { let v = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (v) { d += v & 1; v >>= 1; } }
  return d;
}

export async function getSettings(db) {
  const { data } = await db.from("road_settings").select("*").eq("id", 1).maybeSingle();
  return data || null;
}
export const isOpen = (s, now = Date.now()) => !!s && s.enabled && now >= new Date(s.starts_at).getTime() && now <= new Date(s.ends_at).getTime();

async function count(q) { const { count: c } = await q; return c ?? 0; }

// Public totals for the event: people who joined, and people who finished at least one path. No names.
export async function roadCounts(db) {
  const onRoad = await count(db.from("road_joins").select("username", { count: "exact", head: true }));
  const { data } = await db.from("road_progress").select("username").limit(10000);
  const finished = new Set((data || []).map((r) => r.username)).size;
  return { on_road: onRoad, finished_people: finished };
}

// Returns { done, have, need } for one path, counting only from the user's join date.
export async function pathProgress(db, username, path, joinedAt, now = Date.now()) {
  const u = username, since = new Date(joinedAt).toISOString();
  if (path === "streak") {
    // Fresh start: only posts made after joining count, as one unbroken run (shields and pauses keep a run alive the same way they keep a streak).
    const { data } = await db.from("ScoreEvents").select("metadata,created_at").ilike("username", u).eq("event_type", "daily_proof").gte("created_at", since).order("created_at", { ascending: true }).limit(500);
    let run = 0, best = 0, prev = null;
    for (const r of data || []) {
      const st = Number(r.metadata?.streak) || 0;
      if (!st) continue;
      if (prev === null) run = 1;
      else if (st === prev) continue;                 // same day twice
      else if (st > prev) run += st - prev;           // kept going
      else run = 1;                                   // streak reset: start a new run
      prev = st; best = Math.max(best, run);
    }
    return { done: best >= 30, have: Math.min(best, 30), need: 30 };
  }
  if (path === "wear") {
    const { data: w } = await db.from("road_wear").select("streak_start,last_match,last_check_at").eq("username", u).maybeSingle();
    const days = w?.last_match && w.streak_start ? Math.floor((now - new Date(w.streak_start).getTime()) / DAY) : 0;
    return { done: days >= WEAR_DAYS, have: Math.min(days, WEAR_DAYS), need: WEAR_DAYS, extra: { lastCheckAt: w?.last_check_at || null, match: w?.last_check_at ? !!w.last_match : null, streakStart: w?.last_match && w?.streak_start ? w.streak_start : null } };
  }
  if (path === "community") {
    const n = await count(db.from("Referrals").select("id", { count: "exact", head: true }).eq("referrer_username", u).eq("status", "converted").gte("converted_at", since));
    const inGrove = (await count(db.from("grove_members").select("id", { count: "exact", head: true }).eq("username", u).is("left_at", null))) > 0;
    return { done: n >= 3 && inGrove, have: Math.min(n, 3), need: 3, extra: { inGrove } };
  }
  if (path === "explorer") {
    const finds = await count(db.from("FieldGuideEntries").select("id", { count: "exact", head: true }).ilike("username", u).eq("status", "approved").gte("submitted_at", since));
    const { data: days } = await db.from("ScoreEvents").select("created_at").ilike("username", u).eq("event_type", "daily_proof").gte("created_at", since).limit(400);
    const postDays = new Set((days || []).map((r) => String(r.created_at).slice(0, 10))).size;
    return { done: finds >= 20 && postDays >= 14, have: Math.min(finds, 20), need: 20, extra: { postDays: Math.min(postDays, 14), postDaysNeed: 14 } };
  }
  return { done: false, have: 0, need: 1 };
}

// Full picture for one user. Finished paths are stored so they stay finished.
export async function evaluate(db, username, now = Date.now()) {
  const u = username.toLowerCase();
  const settings = await getSettings(db);
  const [{ data: join }, { data: prog }, { data: claim }, { data: prof }, { data: xl }, { data: bonus }] = await Promise.all([
    db.from("road_joins").select("*").eq("username", u).maybeSingle(),
    db.from("road_progress").select("path,completed_at").eq("username", u),
    db.from("road_claims").select("claimed_at,path").eq("username", u).maybeSingle(),
    db.from("Profiles").select("wallet_address,wallet_verified").ilike("username", u).maybeSingle(),
    db.from("x_links").select("x_username").eq("username", u).maybeSingle(),
    db.from("road_bonuses").select("awarded_at").eq("username", u).maybeSingle(),
  ]);
  const doneStored = new Set((prog || []).map((r) => r.path));
  const paths = {};
  for (const k of PATH_KEYS) {
    if (doneStored.has(k)) { paths[k] = { done: true, have: PATHS[k].target, need: PATHS[k].target }; continue; }
    if (!join) { paths[k] = { done: false, have: 0, need: PATHS[k].target }; continue; }
    const p = await pathProgress(db, u, k, join.joined_at, now);
    paths[k] = p;
    if (p.done) { await db.from("road_progress").upsert({ username: u, path: k }, { onConflict: "username,path", ignoreDuplicates: true }); doneStored.add(k); }
  }
  if (paths.wear && !paths.wear.done) paths.wear.extra = { ...(paths.wear.extra || {}), xConnected: !!xl };
  const all = PATH_KEYS.every((k) => paths[k].done);
  let bonusAwarded = !!bonus;
  if (all && !bonus && join) { const { data: ok } = await db.rpc("road_award_all_paths", { p_username: u }); if (ok) bonusAwarded = true; }
  const walletOk = !!(prof?.wallet_address && prof?.wallet_verified);
  const xOk = !!xl;
  const finished = PATH_KEYS.filter((k) => paths[k].done);
  return {
    open: isOpen(settings, now),
    settings: settings && { enabled: settings.enabled, starts_at: settings.starts_at, ends_at: settings.ends_at, mint_cap: settings.mint_cap, bonus_points: settings.bonus_points },
    joined: !!join, path: join?.path || null, paths, finished, all, bonusAwarded,
    requirements: { wallet: walletOk, x: xOk },
    claim: claim ? { claimed_at: claim.claimed_at, path: claim.path } : null,
    canClaim: !claim && isOpen(settings, now) && finished.length > 0 && walletOk && xOk,
  };
}

// App-only X token (client credentials) for reading a profile picture.
export async function xAppToken(env = process.env, fetchImpl = fetch) {
  const id = env.X_CLIENT_ID, secret = env.X_CLIENT_SECRET;
  if (!id || !secret) return null;
  const r = await fetchImpl("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const j = await r.json().catch(() => ({}));
  return j.access_token || null;
}
// X serves "_normal" (48px) by default; ask for the larger file.
export const bigImage = (u) => String(u || "").replace(/_normal(\.\w+)$/, "_400x400$1");
