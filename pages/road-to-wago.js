// /road-to-wago: pick one path, finish it, claim a free WAGO Origins mint spot.
import { useState, useEffect, useCallback } from "react";
import Head from "next/head";
import Link from "next/link";
import { V2, V2GlobalCSS } from "../utils/v2Theme";
import { SiteLinks, SiteMobileMenu } from "../components/SiteMenu";

const PATHS = {
  streak:    { label: "Streak",        blurb: "Hit a 30 day streak." },
  wear:      { label: "Wear the WAGO", blurb: "Wear the promo WAGO as your X profile picture for 30 days in a row." },
  community: { label: "Community",     blurb: "Get 3 friends to lock in a 7 day streak, and be in a Grove." },
  explorer:  { label: "Explorer",      blurb: "Log 20 Field Guide finds and post on 14 different days." },
};
const ICONS = { streak: "/road/streak.png", wear: "/road/wear.png", community: "/road/community.png", explorer: "/road/explorer.png" };
const ORDER = ["streak", "wear", "community", "explorer"];

function Bar({ have, need, done }) {
  const pct = Math.min(100, Math.round((have / need) * 100));
  return (
    <div style={{ height: 10, borderRadius: 6, background: "#e6efd9", overflow: "hidden" }}>
      <div style={{ width: `${done ? 100 : pct}%`, height: "100%", background: done ? "#e8b83a" : V2.grassDark || "#2f7a14", transition: "width .5s" }} />
    </div>
  );
}

// Where the player is on the whole road: Start > Finish a path > Claim the spot > Every path.
function roadPosition(st) {
  if (!st || !st.joined) return 0;
  const done = st.finished?.length || 0;
  if (st.claim) return 66 + Math.max(0, done - 1) * (34 / 3);
  if (done > 0) return 33;
  const best = Math.max(0, ...ORDER.map((k) => { const p = st.paths?.[k]; return p ? Math.min(1, p.have / p.need) : 0; }));
  return Math.max(3, Math.round(best * 31));
}
const STOPS = [["Start", 0], ["Finish a path", 33], ["Claim spot", 66], ["Every path", 100]];

// The prize at the end of the road: a golden WAGO. A dark silhouette until every path is finished, then it lights up.
function GoldenWago({ lit }) {
  const petals = Array.from({ length: 7 }, (_, i) => i * (360 / 7));
  return (
    <svg className={"rw-gold" + (lit ? " lit" : "")} viewBox="-60 -60 120 120" aria-hidden="true">
      <defs>
        <radialGradient id="gwFace" cx="40%" cy="35%" r="75%"><stop offset="0" stopColor="#fff3a6" /><stop offset=".55" stopColor="#ffd21a" /><stop offset="1" stopColor="#e39a00" /></radialGradient>
        <linearGradient id="gwRay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe36b" /><stop offset="1" stopColor="#f0a800" /></linearGradient>
      </defs>
      {petals.map((a) => <ellipse key={a} cx="0" cy="-37" rx="13" ry="19" transform={`rotate(${a})`} fill="url(#gwRay)" stroke="#1a1000" strokeWidth="3.2" />)}
      <circle r="31" fill="url(#gwFace)" stroke="#1a1000" strokeWidth="3.4" />
      <ellipse cx="-11" cy="-8" rx="4" ry="6" fill="#1a1000" /><ellipse cx="11" cy="-8" rx="4" ry="6" fill="#1a1000" />
      <circle cx="-9.6" cy="-10.5" r="1.4" fill="#fff" /><circle cx="12.4" cy="-10.5" r="1.4" fill="#fff" />
      <path d="M-11 6 Q0 20 11 6 Q0 10 -11 6Z" fill="#c2253a" stroke="#1a1000" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M-4 27 Q-17 22 -20 31 Q-8 36 -2 29Z M4 27 Q17 22 20 31 Q8 36 2 29Z" fill="#4da824" stroke="#1a1000" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M-24 -21 Q-18 -30 -9 -31" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

function RoadBar({ st }) {
  const pos = roadPosition(st);
  const done = st.finished?.length || 0;
  const all = done >= 4;
  return (
    <div className="rw-road" aria-label={`Road progress ${Math.round(pos)} percent`}>
      <div className="rw-road-track">
        <div className={"rw-road-fill" + (pos > 66 ? " gold" : "")} style={{ width: `${pos}%` }} />
        {STOPS.filter(([, at]) => at < 100).map(([, at]) => <span key={at} className={"rw-road-dot" + (pos >= at ? " on" : "")} style={{ left: `${at}%` }} />)}
        <div className={"rw-road-prize" + (all ? " lit" : "")}><GoldenWago lit={all} /></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {!all && <img className="rw-road-wago" src="/road/wear.png" alt="" style={{ left: `${pos}%` }} />}
      </div>
      <div className="rw-road-labels">
        {STOPS.filter(([, at]) => at < 100).map(([t, at]) => <span key={t} className={pos >= at ? "on" : ""} style={{ left: `${at}%` }}>{t}</span>)}
      </div>
      <div className="rw-road-cap">{all ? "Golden WAGO unlocked. Finisher badge and bonus earned." : `${done} of 4 paths finished. Finish all four to unlock the Golden WAGO.`}</div>
    </div>
  );
}

export default function RoadToWago() {
  const [username, setUsername] = useState("");
  const [typed, setTyped] = useState("");
  const [st, setSt] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pool, setPool] = useState([]);
  useEffect(() => { fetch("/api/road/pool").then((r) => r.json()).then((j) => setPool(j.pool || [])).catch(() => {}); }, []);

  const load = useCallback(async (u) => {
    if (!u) return;
    setErr("");
    try {
      const r = await fetch(`/api/road/state?username=${encodeURIComponent(u)}`);
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 || r.status === 403) { setSt(null); setErr("Sign in with Google on your profile first, then come back."); return; }
      if (!r.ok) throw new Error(j.error || "Could not load.");
      setSt(j);
    } catch (e) { setErr(e.message); }
  }, []);

  useEffect(() => {
    try { const s = localStorage.getItem("pog_username"); if (s) { setUsername(s); setTyped(s); load(s); } } catch {}
  }, [load]);

  const post = async (url, body) => {
    setBusy(true); setErr("");
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, ...body }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "Something went wrong.");
      await load(username);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };

  const left = st?.settings ? Math.max(0, st.settings.mint_cap - (st.claimed_total || 0)) : null;
  const ends = st?.settings ? new Date(st.settings.ends_at).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : "";
  const card = { background: "#fff", border: "2px solid #2b1700", boxShadow: "0 4px 0 rgba(43,23,0,.22)", borderRadius: 16, padding: 18 };

  return (
    <div style={{ minHeight: "100vh", background: "radial-gradient(ellipse 120% 420px at 50% 0, #ffb347 0, rgba(255,179,71,0) 70%), linear-gradient(180deg, #ff8a1f 0, #ff9a35 55%, #ffb25c 100%)", fontFamily: V2.fontSans, color: "#1f2d17" }}>
      <Head><title>Road to WAGO | Proof of Grass</title></Head>
      <style>{V2GlobalCSS + `
        .rw-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        @media(max-width:560px){.rw-grid{grid-template-columns:minmax(0,1fr)}}
        .rw-hero{position:relative;border-radius:18px;overflow:hidden;border:2px solid #2b1700;box-shadow:0 6px 0 rgba(43,23,0,.25);margin-bottom:14px;background:#fbf4de}
        .rw-hero img{display:block;width:100%;height:auto}
        .rw-hero-text h1{margin:0 0 6px;color:${V2.forestGreen};line-height:1.05;font-size:clamp(30px,5.4vw,46px)}
        .rw-hero-text p{margin:0;font-size:15.5px;line-height:1.45}
        .rw-hero-text{padding:14px 16px 4px}
        @media(min-width:640px){.rw-hero-text{position:absolute;left:4%;top:9%;width:40%;padding:0}}
        .rw-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 16px}
        .rw-step{background:#fff;border:2px solid #2b1700;box-shadow:0 4px 0 rgba(43,23,0,.22);border-radius:14px;overflow:hidden;text-align:center}
        .rw-step img{display:block;width:100%;aspect-ratio:1;object-fit:cover}
        .rw-step b{display:block;padding:8px 6px 10px;font-size:13.5px}
        .rw-pass{position:relative;max-width:360px;margin:12px auto 0;border-radius:16px;overflow:hidden;container-type:inline-size}
        .rw-pass img{display:block;width:100%;aspect-ratio:1;object-fit:cover}
        .rw-pass-ticket{position:absolute;left:29%;top:17%;width:42%;height:16%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#5a3d00;line-height:1.1}
        .rw-pass-ticket b{font-size:5cqw;letter-spacing:.06em}
        .rw-pass-ticket span{font-size:4cqw;font-weight:800;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .rw-road{margin:8px 6px 18px;padding:0 54px 0 14px}
        .rw-road-prize{position:absolute;left:100%;top:50%;width:84px;height:84px;margin:-42px 0 0 -10px}
        .rw-gold{width:100%;height:100%;display:block;filter:grayscale(1) brightness(.28) contrast(1.1);opacity:.85;transition:filter .6s}
        .rw-gold.lit{filter:drop-shadow(0 0 8px rgba(255,214,60,.95)) drop-shadow(0 3px 0 rgba(43,23,0,.35));opacity:1;animation:rwGlow 2.4s ease-in-out infinite}
        @keyframes rwGlow{50%{filter:drop-shadow(0 0 16px rgba(255,236,120,1)) drop-shadow(0 3px 0 rgba(43,23,0,.35));transform:scale(1.06)}}
        .rw-road-fill.gold{background:repeating-linear-gradient(135deg,#f0b400 0 10px,#ffd24a 10px 20px)}
        .rw-road-cap{margin-top:2px;font-size:13px;font-weight:700;color:#2b1700;text-align:center}
        @media(prefers-reduced-motion:reduce){.rw-gold.lit{animation:none}}
        .rw-road-track{position:relative;height:14px;border-radius:8px;background:#fff3dc;border:2px solid #2b1700}
        .rw-road-fill{position:absolute;left:0;top:0;bottom:0;border-radius:8px;background:repeating-linear-gradient(135deg,#3f8f1c 0 10px,#4da824 10px 20px);transition:width .8s cubic-bezier(.2,.8,.2,1)}
        .rw-road-dot{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#fff;border:2px solid #9bb88a}
        .rw-road-dot.on{background:#e8b83a;border-color:#a47a00}
        .rw-road-wago{position:absolute;top:50%;width:38px;height:38px;margin:-19px 0 0 -19px;transition:left .8s cubic-bezier(.2,.8,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.25))}
        .rw-road-labels{position:relative;height:34px;margin-top:14px}
        .rw-road-labels span{position:absolute;transform:translateX(-50%);font-size:12px;font-weight:700;color:rgba(43,23,0,.72);white-space:nowrap;text-align:center}
        .rw-road-labels span:first-child{transform:translateX(-30%)}
        .rw-road-labels span:last-child{transform:translateX(-12%);color:#2b1700;font-weight:800;text-align:left}
        .rw-road-labels span.on{color:#2b1700;font-weight:800}
        @media(max-width:480px){.rw-road-labels span{font-size:10.5px;white-space:normal;width:60px}}
        .rw-spots{height:8px;border-radius:5px;background:#e6efd9;overflow:hidden;margin-top:6px}
        .rw-spots i{display:block;height:100%;background:#e8b83a}
        .rw-ico{width:52px;height:52px;flex:none}
        .rw-path{cursor:pointer;transition:transform .2s,box-shadow .2s}
        .rw-path:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(26,74,10,.12)}
      `}</style>
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "20px 16px 60px" }}>
        <div className="rw-nav" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <SiteLinks username={username} /><SiteMobileMenu username={username} />
        </div>
        <div className="rw-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/road/banner.jpg" alt="WAGO walking the road toward the sunrise" />
          <div className="rw-hero-text">
            <h1>Road to WAGO</h1>
            <p>Pick a path. Finish it and a free WAGO Origins mint spot is yours.</p>
          </div>
        </div>
        <p style={{ fontSize: 15, lineHeight: 1.55, margin: "0 0 16px", fontWeight: 600, color: "#2b1700" }}>
          Finish every path and you also earn {st?.settings?.bonus_points ?? 500} Grass Score and the Road to WAGO Finisher badge. Minting is free, you only pay network gas.
        </p>

        {st && st.joined && <RoadBar st={st} />}
        <div className="rw-steps">
          {[["pick", "Pick a path"], ["finish", "Finish it"], ["claim", "Claim your spot"]].map(([k, t], i) => (
            <div key={k} className="rw-step">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/road/${k}.jpg`} alt="" loading="lazy" />
              <b>{i + 1}. {t}</b>
            </div>
          ))}
        </div>

        {!username && (
          <div style={{ ...card, marginBottom: 14 }}>
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Your username" style={{ boxSizing: "border-box", width: "100%", border: `1px solid ${V2.borderSoft}`, borderRadius: 8, padding: "10px 12px", fontSize: 16 }} />
            <button onClick={() => { const u = typed.replace(/@/g, "").trim().toLowerCase(); setUsername(u); load(u); }} style={{ marginTop: 8, padding: "10px 16px", borderRadius: 8, border: 0, background: V2.forestGreen, color: "#fff", fontWeight: 700, cursor: "pointer" }}>Continue</button>
          </div>
        )}
        {err && <div style={{ ...card, background: "#fff4f0", marginBottom: 14, fontSize: 14 }}>{err}</div>}

        {st && !st.open && (
          <div style={{ ...card, background: "#fffbe6", marginBottom: 14 }}>Road to WAGO is not open right now.</div>
        )}
        {st?.open && (
          <div style={{ fontSize: 14, marginBottom: 14, fontWeight: 700, color: "#2b1700" }}>
            {left} of {st.settings.mint_cap} free spots left. Closes {ends}.
            <div className="rw-spots" role="img" aria-label="Free spots claimed"><i style={{ width: `${Math.min(100, Math.round(((st.claimed_total || 0) / (st.settings.mint_cap || 1)) * 100))}%` }} /></div>
          </div>
        )}

        {st && !st.claim && (
          <>
            {!st.joined && st.open && (
              <button disabled={busy} onClick={() => post("/api/road/join", {})} style={{ marginBottom: 14, padding: "12px 20px", borderRadius: 10, border: 0, background: V2.forestGreen, color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer" }}>Start the road</button>
            )}
            <div className="rw-grid">
              {ORDER.map((k) => {
                const p = st.paths[k], mine = st.path === k;
                return (
                  <div key={k} className={st.joined && !p.done ? "rw-path" : ""} onClick={() => st.joined && st.open && !p.done && !mine && post("/api/road/join", { path: k })}
                    style={{ ...card, borderColor: p.done ? "#e8b83a" : mine ? V2.forestGreen : "#2b1700", borderWidth: 2 }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="rw-ico" src={ICONS[k]} alt="" />
                      <b style={{ fontSize: 17, flex: 1, minWidth: 0 }}>{PATHS[k].label}</b>
                      <span style={{ fontSize: 11.5, fontWeight: 800, textAlign: "right", color: p.done ? "#a47a00" : "#5b6b50" }}>{p.done ? "DONE" : mine ? "YOUR PATH" : st.joined ? "TAP TO SWITCH" : ""}</span>
                    </div>
                    <p style={{ fontSize: 13.5, margin: "6px 0 10px", lineHeight: 1.45 }}>{PATHS[k].blurb}</p>
                    {st.joined && <><Bar have={p.have} need={p.need} done={p.done} />
                      <div style={{ fontSize: 12.5, marginTop: 6, opacity: 0.8 }}>
                        {k === "wear" ? `${p.have} of ${p.need} days` : k === "community" ? `${p.have} of ${p.need} friends${p.extra && !p.extra.inGrove ? " | join a Grove" : ""}` : k === "explorer" ? `${p.have} of ${p.need} finds | ${p.extra?.postDays ?? 0} of 14 days` : `${p.have} of ${p.need} days`}
                      </div></>}
                  </div>
                );
              })}
            </div>
            {pool.length > 0 && (st.path === "wear" || !st.joined) && (
              <div style={{ ...card, marginTop: 12 }}>
                <b>Pick your WAGO</b>
                <p style={{ fontSize: 13, margin: "4px 0 10px" }}>Any one of these counts. Save it, then set it as your X profile picture.</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(110px,1fr))", gap: 10 }}>
                  {pool.map((p) => (
                    <a key={p.id} href={p.image_url} download={`${p.label.replace(/\s+/g, "-").toLowerCase()}.png`} style={{ textDecoration: "none", color: "inherit", textAlign: "center" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.image_url} alt={p.label} loading="lazy" style={{ width: "100%", aspectRatio: "1", borderRadius: 12, display: "block" }} />
                      <span style={{ fontSize: 12, fontWeight: 700, color: V2.forestGreen }}>Save</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
            {st.path === "wear" && <p style={{ fontSize: 13, fontWeight: 600, color: "#2b1700", marginTop: 12 }}>We check your X profile picture once a day. Connect your X account on your profile. Changing the picture restarts the 30 days.</p>}
            <p style={{ fontSize: 13, fontWeight: 600, color: "#2b1700", marginTop: 10 }}>Progress counts from the day you start. Finished paths stay finished, and you can switch paths any time.</p>
          </>
        )}

        {st && (st.finished.length > 0 || st.claim) && (
          <div style={{ ...card, marginTop: 14, borderColor: "#e8b83a", background: "linear-gradient(180deg,#fffbea,#fff)" }}>
            {st.claim ? (
              <>
                <b style={{ fontSize: 17 }}>Your free mint spot is locked in.</b>
                <p style={{ fontSize: 14, margin: "6px 0 0" }}>We will announce the mint date. Your verified wallet is on the list. Minting is free, you only pay network gas.</p>
                <div className="rw-pass">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/road/claim.jpg" alt="WAGO holding up a golden ticket" />
                  <div className="rw-pass-ticket"><b>FREE MINT</b><span>@{username}</span></div>
                </div>
              </>
            ) : (
              <>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/road/capsule.jpg" alt="" style={{ width: 64, height: 64, borderRadius: 12, flex: "none" }} />
                  <b style={{ fontSize: 17 }}>Path finished. Claim your spot.</b>
                </div>
                <ul style={{ fontSize: 14, lineHeight: 1.7, paddingLeft: 18, margin: "8px 0" }}>
                  <li>Verified Solana wallet: {st.requirements.wallet ? "ready" : <Link href="/profile">add one on your profile</Link>}</li>
                  <li>Connected X account: {st.requirements.x ? "ready" : <Link href="/profile">connect on your profile</Link>}</li>
                </ul>
                <button disabled={busy || !st.canClaim} onClick={() => post("/api/road/claim", {})} style={{ padding: "12px 20px", borderRadius: 10, border: 0, background: st.canClaim ? "#e8b83a" : "#ccc", color: "#1f2d17", fontWeight: 800, cursor: st.canClaim ? "pointer" : "default" }}>Claim free mint spot</button>
              </>
            )}
          </div>
        )}
        {st?.all && <p style={{ marginTop: 12, fontWeight: 700 }}>Every path finished. {st.bonusAwarded ? "Bonus awarded." : "Bonus on its way."}</p>}
      </div>
    </div>
  );
}
