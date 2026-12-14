// /road-to-wago: pick one path, finish it, claim a free WAGO Origins mint spot.
import { useState, useEffect, useCallback } from "react";
import Head from "next/head";
import Link from "next/link";
import { V2, V2GlobalCSS } from "../utils/v2Theme";
import { SiteLinks, SiteMobileMenu } from "../components/SiteMenu";
import ShareCardSheet from "../components/ShareCardSheet";
import { roadPosition, renderRoadCard, roadCaptions, ROAD_TAGS } from "../utils/roadClient";
import { daysLeft, daysLeftLabel, startBy } from "../utils/roadTiming";

const WEAR_DAYS = 30;
const fmtDay = (iso) => { try { return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" }); } catch (e) { return ""; } };
const PATHS = {
  streak:    { label: "Streak",        blurb: "Build a fresh 30 day streak from the day you start." },
  wear:      { label: "Wear the WAGO", blurb: "Wear the promo WAGO as your X profile picture for 30 days in a row." },
  community: { label: "Community",     blurb: "Get 3 friends to reach day 10 on Proof of Grass, and be in a Grove." },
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

const STOPS = [["Start", 0], ["Finish a path", 33], ["Claim spot", 66], ["Every path", 100]];

// The prize at the end of the road: a golden WAGO. A dark silhouette until every path is finished, then it lights up.
function GoldenWago({ lit }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={"rw-gold" + (lit ? " lit" : "")} src="/road/golden-wago.png" alt="" />;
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
  const [sharing, setSharing] = useState(false);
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
  const dl = st?.settings ? daysLeft(st.settings.ends_at) : null;
  const card = { background: "#fff", border: "2px solid #2b1700", boxShadow: "0 4px 0 rgba(43,23,0,.22)", borderRadius: 16, padding: 18 };

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "radial-gradient(ellipse 120% 420px at 50% 0, #ffb347 0, rgba(255,179,71,0) 70%), linear-gradient(180deg, #ff8a1f 0, #ff9a35 55%, #ffb25c 100%)", fontFamily: V2.fontSans, color: "#1f2d17" }}>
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
        .rw-road{margin:34px 6px 18px;padding:0 54px 0 14px}
        .rw-road-prize{position:absolute;left:100%;top:50%;width:84px;height:84px;margin:-42px 0 0 -10px}
        .rw-gold{width:100%;height:100%;display:block;object-fit:contain;filter:grayscale(1) brightness(.28) contrast(1.1);opacity:.85;transition:filter .6s}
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
        .rw-card{position:relative}
        .rw-tuft::before{content:"";position:absolute;top:-30px;right:22px;width:46px;height:40px;background:var(--tuft) center bottom/contain no-repeat;transform-origin:50% 100%;animation:rwSway 4.2s ease-in-out infinite;pointer-events:none}
        .rw-tuft.l::before{right:auto;left:26px;animation-delay:-1.6s}
        .rw-t1{--tuft:url(/road/grass/tuft1.png)}.rw-t2{--tuft:url(/road/grass/tuft2.png)}.rw-t3{--tuft:url(/road/grass/tuft3.png)}
        .rw-t2::before{width:62px;height:38px}
        @keyframes rwSway{50%{rotate:4deg}}
        .rw-ground{position:relative;flex:none;margin-top:30px;aspect-ratio:1600/465;max-height:200px;background:url(/road/grass/hill.webp) center bottom/100% 100% no-repeat;pointer-events:none}
        .rw-ground2{flex:none;height:30px;margin-top:-2px;background:#165b04}
        .rw-ground img{position:absolute;bottom:34%;height:auto}
        .rw-g-daisy{left:7%;width:clamp(34px,8vw,58px)}
        .rw-g-mush{right:9%;width:clamp(38px,9vw,64px);bottom:30%!important}
        .rw-g-clover{left:46%;width:clamp(26px,6vw,42px);bottom:26%!important}
        .rw-hero .rw-fly{position:absolute;right:5%;top:7%;width:clamp(38px,9vw,60px);height:auto;animation:rwFly 6s ease-in-out infinite;pointer-events:none;z-index:2}
        @keyframes rwFly{0%,100%{transform:translate(0,0) rotate(-6deg)}25%{transform:translate(-14px,8px) rotate(5deg)}50%{transform:translate(-4px,18px) rotate(-3deg)}75%{transform:translate(10px,6px) rotate(6deg)}}
        .rw-spotsw{position:relative;margin-top:26px}
        .rw-bug{position:absolute;bottom:9px;width:26px;height:auto;animation:rwBug 16s linear infinite alternate;pointer-events:none}
        @keyframes rwBug{from{left:0}to{left:calc(100% - 26px)}}
        @media(prefers-reduced-motion:reduce){.rw-tuft::before,.rw-fly,.rw-bug{animation:none}}
        .rw-ico{width:52px;height:52px;flex:none}
        .rw-path{cursor:pointer;transition:transform .2s,box-shadow .2s}
        .rw-path:hover{transform:translateY(-2px);box-shadow:0 8px 22px rgba(26,74,10,.12)}
      `}</style>
      <div style={{ maxWidth: 760, width: "100%", boxSizing: "border-box", margin: "0 auto", padding: "20px 16px 24px", flex: 1 }}>
        <div className="rw-nav" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <SiteLinks username={username} /><SiteMobileMenu username={username} />
        </div>
        <div className="rw-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/road/banner.jpg" alt="WAGO walking the road toward the sunrise" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="rw-fly" src="/road/grass/butterfly.png" alt="" />
          <div className="rw-hero-text">
            <h1>Road to WAGO</h1>
            <p>Pick a path. Finish it and a free WAGO Origins mint spot is yours.</p>
          </div>
        </div>
        <p style={{ fontSize: 15, lineHeight: 1.55, margin: "0 0 16px", fontWeight: 600, color: "#2b1700" }}>
          Finish every path and you also earn {st?.settings?.bonus_points ?? 500} Grass Score and the Road to WAGO Finisher badge. Minting is free, you only pay network gas.
        </p>

        {st && st.joined && <RoadBar st={st} />}
        {st && st.joined && (
          <button onClick={() => setSharing(true)} style={{ display: "block", width: "100%", margin: "0 0 16px", padding: "14px 18px", borderRadius: 14, border: "2px solid #2b1700", boxShadow: "0 4px 0 rgba(43,23,0,.25)", background: "#fff", color: "#2b1700", fontWeight: 800, fontSize: 16, cursor: "pointer" }}>
            Share my road on X
          </button>
        )}
        {sharing && st && (
          <ShareCardSheet title="My Road to WAGO" filename="road-to-wago.png" captions={roadCaptions({ ...st, spotsLeft: left })} tags={ROAD_TAGS}
            render={() => renderRoadCard(st, username)} onClose={() => setSharing(false)} />
        )}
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
            {left} of {st.settings.mint_cap} free spots left. Closes {ends}{dl != null ? ` (${daysLeftLabel(dl)})` : ""}.
            {st.on_road > 0 && <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4, opacity: 0.85 }}>{st.on_road} on the Road now{st.finished_people > 0 ? `, ${st.finished_people} finished a path` : ", first finishers still to come"}.</div>}
            <div className="rw-spotsw">{/* eslint-disable-next-line @next/next/no-img-element */}<img className="rw-bug" src="/road/grass/ladybug.png" alt="" />
            <div className="rw-spots" role="img" aria-label="Free spots claimed"><i style={{ width: `${Math.min(100, Math.round(((st.claimed_total || 0) / (st.settings.mint_cap || 1)) * 100))}%` }} /></div></div>
          </div>
        )}

        {st && !st.claim && (
          <>
            {!st.joined && st.open && (
              <button disabled={busy} onClick={() => post("/api/road/join", {})} style={{ marginBottom: 14, padding: "12px 20px", borderRadius: 10, border: 0, background: V2.forestGreen, color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer" }}>Start the road</button>
            )}
            <div className="rw-grid">
              {ORDER.map((k, i) => {
                const p = st.paths[k], mine = st.path === k;
                return (
                  <div key={k} className={"rw-card rw-tuft rw-t" + (i % 3 + 1) + (i % 2 ? " l" : "") + (st.joined && !p.done ? " rw-path" : "")} onClick={() => st.joined && st.open && !p.done && !mine && post("/api/road/join", { path: k })}
                    style={{ ...card, borderColor: p.done ? "#e8b83a" : mine ? V2.forestGreen : "#2b1700", borderWidth: 2 }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="rw-ico" src={ICONS[k]} alt="" />
                      <b style={{ fontSize: 17, flex: 1, minWidth: 0 }}>{PATHS[k].label}</b>
                      <span style={{ fontSize: 11.5, fontWeight: 800, textAlign: "right", color: p.done ? "#a47a00" : "#5b6b50" }}>{p.done ? "DONE" : mine ? "YOUR PATH" : st.joined ? "TAP TO SWITCH" : ""}</span>
                    </div>
                    <p style={{ fontSize: 13.5, margin: "6px 0 10px", lineHeight: 1.45 }}>{PATHS[k].blurb}</p>
                    {st.open && !p.done && (k === "streak" || k === "wear") && (() => {
                      const sb = startBy(st.settings.ends_at, 30);
                      if (!sb) return null;
                      return <div style={{ fontSize: 12.5, fontWeight: 800, margin: "0 0 8px", color: sb.passed ? "#a33" : "#7a5200" }}>{sb.passed ? "Too late to finish this path before the close. Pick another." : `Takes 30 days. Start by ${fmtDay(sb.at)} to make it.`}</div>;
                    })()}
                    {st.joined && <><Bar have={p.have} need={p.need} done={p.done} />
                      <div style={{ fontSize: 12.5, marginTop: 6, opacity: 0.8 }}>
                        {k === "wear" ? `${p.have} of ${p.need} days${!p.done && p.extra?.streakStart ? " | started " + fmtDay(p.extra.streakStart) : ""}` : k === "community" ? `${p.have} of ${p.need} friends${p.extra && !p.extra.inGrove ? " | join a Grove" : ""}` : k === "explorer" ? `${p.have} of ${p.need} finds | ${p.extra?.postDays ?? 0} of 14 days` : `${p.have} of ${p.need} days`}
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
            {st.path === "wear" && !st.paths.wear.done && (() => {
              const x = st.paths.wear.extra || {};
              const have = st.paths.wear.have || 0, left = Math.max(0, WEAR_DAYS - have);
              const msg = !x.xConnected ? "Connect your X account on your profile so we can see your picture."
                : x.match === null ? "Not checked yet. We check once a day (around 10:40 PM Eastern), so your first result shows tomorrow morning."
                : x.match ? `Last check${x.lastCheckAt ? " (" + fmtDay(x.lastCheckAt) + ")" : ""}: we saw your promo WAGO. The 30 days are running${x.streakStart ? ", started " + fmtDay(x.streakStart) : ""}. About ${left} day${left === 1 ? "" : "s"} to go.`
                : `Heads up: at the last check${x.lastCheckAt ? " (" + fmtDay(x.lastCheckAt) + ")" : ""} we could not find a promo WAGO, so your count is back at 0. Set one as your X picture again and the 30 days start from the next check.`;
              const miss = x.xConnected && x.match === false;
              return <div style={{ ...card, marginTop: 12, padding: 14, fontSize: 14, fontWeight: 700, borderColor: x.match ? "#4da824" : miss ? "#c0392b" : "#2b1700", ...(miss ? { background: "#fdecea" } : {}) }}>{msg}</div>;
            })()}
            {st.path === "wear" && <p style={{ fontSize: 13, fontWeight: 600, color: "#2b1700", marginTop: 12 }}>We check your X profile picture once a day. Connect your X account on your profile. Changing the picture restarts the 30 days.</p>}
            <p style={{ fontSize: 13, fontWeight: 600, color: "#2b1700", marginTop: 10 }}>Progress counts from the day you start. Finished paths stay finished, and you can switch paths any time.</p>
          </>
        )}

        {st && (st.finished.length > 0 || st.claim) && (
          <div className="rw-card rw-tuft rw-t3 l" style={{ ...card, marginTop: 24, borderColor: "#e8b83a", background: "linear-gradient(180deg,#fffbea,#fff)" }}>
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
      <div className="rw-ground" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="rw-g-daisy" src="/road/grass/daisy.png" alt="" loading="lazy" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="rw-g-mush" src="/road/grass/mushroom.png" alt="" loading="lazy" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="rw-g-clover" src="/road/grass/clover.png" alt="" loading="lazy" />
      </div>
      <div className="rw-ground2" aria-hidden="true" />
    </div>
  );
}
