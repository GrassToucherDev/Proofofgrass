// pages/grass-draw/live.js — the public Grass Draw live reveal.
// The server controls what is visible and when (see /api/grass-draw/live); this page only plays it back.
import { useState, useEffect, useRef, useCallback } from "react";
import Head from "next/head";
import Link from "next/link";
import { V2, V2Styles, V2GlobalCSS } from "../../utils/v2Theme";
import { SiteLinks, SiteMobileMenu } from "../../components/SiteMenu";
import Ico from "../../components/Ico";

const PRIZE_ART = { grass_score: "/badges/grass-score-2.png", shield: "/wheel/shield.png", profile_pack: "/wheel/pack-retro-covers.png", nft: "/wheel/nft.png" };
const prizeArt = (t) => PRIZE_ART[t] || "/wheel/grass-tickets.png";
const CONFETTI = Array.from({ length: 44 }, (_, i) => ({ l: (i * 23) % 100, d: 2.6 + (i % 6) * 0.4, dl: (i % 9) * 0.18, c: ["#7dc832", "#f6b93b", "#f9d06b", "#cfeeb0", "#ffffff"][i % 5], r: (i * 47) % 360 }));
const fmtClock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}` : `${m}:${String(x).padStart(2, "0")}`;
};

export default function GrassDrawLive() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  const [viewer, setViewer] = useState("");
  useEffect(() => { try { const u = localStorage.getItem("pog_username"); if (u) setViewer(u.replace(/@/g, "").toLowerCase().trim()); } catch {} }, []);
  const [offset, setOffset] = useState(0);          // server time minus this device's time
  const [tick, setTick] = useState(0);
  const [fresh, setFresh] = useState(0);            // reveal number that just arrived (for the pop-in)
  const [cheer, setCheer] = useState(false);     // the crowd cheers for a few seconds after each reveal
  useEffect(() => { if (!fresh) return; setCheer(true); const t = setTimeout(() => setCheer(false), 3000); return () => clearTimeout(t); }, [fresh]);
  const seen = useRef(0);
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const t0 = Date.now();
      const r = await fetch("/api/grass-draw/live", { cache: "no-store" });
      const j = await r.json();
      if (!r.ok) throw new Error();
      const t1 = Date.now();
      setOffset(j.server_now - (t0 + t1) / 2);
      setData(j); setErr(false);
      const n = j.winners?.length || 0;
      if (n > seen.current) { setFresh(n); seen.current = n; }
      // Look again right when the next reveal is due; otherwise on a relaxed beat.
      clearTimeout(timer.current);
      const wait = j.next_reveal_in_ms != null ? Math.min(Math.max(j.next_reveal_in_ms + 250, 600), 4000)
        : j.phase === "countdown" ? Math.min(Math.max(j.countdown_ms + 300, 800), 3000)
        : j.phase === "done" ? 15000 : j.phase === "none" ? 20000 : 5000;
      timer.current = setTimeout(load, wait);
    } catch { setErr(true); clearTimeout(timer.current); timer.current = setTimeout(load, 6000); }
  }, []);

  useEffect(() => { load(); return () => clearTimeout(timer.current); }, [load]);
  useEffect(() => { const i = setInterval(() => setTick((n) => n + 1), 250); return () => clearInterval(i); }, []);

  const phase = data?.phase || "none";
  const nowServer = Date.now() + offset;
  const untilStart = data?.scheduled_at ? new Date(data.scheduled_at).getTime() - nowServer : null;
  const untilGo = data?.started_at ? new Date(data.started_at).getTime() - nowServer : null;
  const winners = data?.winners || [];
  const pool = data?.pool || [];
  const last = winners[winners.length - 1];
  void tick;

  const css = V2GlobalCSS + `
    .gdl-wrap { max-width: 880px; margin: 0 auto; padding: 28px 16px 64px; }
    .gdl-stage { position: relative; overflow: hidden; border-radius: 20px; padding: 34px 18px 120px; text-align: center;
      background: url(/draw/stage.webp) center bottom / cover no-repeat, #0d2a05; color: #f3ffe6; min-height: clamp(380px, 58vw, 520px);
      box-shadow: 0 10px 40px rgba(13,42,5,0.35); }
    .gdl-big { font-family: ${V2.fontSerif}; font-weight: 700; font-size: clamp(44px, 12vw, 96px); line-height: 1; letter-spacing: 0.02em; }
    .gdl-sub { color: #fffdf0; font-size: 15px; margin-top: 10px; letter-spacing: .1em; text-transform: uppercase; font-weight: 800; text-shadow: 0 1px 3px rgba(0,0,0,.65), 0 0 14px rgba(0,0,0,.45); }
    .gdl-title { color:#fff3b8; font-size: clamp(20px,4.6vw,30px); font-weight:800; letter-spacing:.12em; text-transform:uppercase; margin:0 0 14px; text-shadow: 0 2px 4px rgba(0,0,0,.7), 0 0 18px rgba(0,0,0,.5); }
    .gdl-chips { position: absolute; inset: 0; pointer-events: none; }
    .gdl-chip { position: absolute; font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 99px;
      background: rgba(125,200,50,.16); color: #cfeeb0; border: 1px solid rgba(125,200,50,.35); white-space: nowrap;
      animation: gdlFloat calc(var(--d, 9s) * 2) ease-in-out infinite; animation-delay: var(--dl, 0s); opacity: .85; }
    .gdl-swirl { animation: gdlSwirl var(--d, 2.4s) linear infinite; }
    @keyframes gdlFloat { 0%,100% { transform: translateY(0) rotate(-3deg);} 50% { transform: translateY(-7px) rotate(1deg);} }
    @keyframes gdlSwirl { from { transform: rotate(0deg) translateX(var(--r, 90px)) rotate(0deg);} to { transform: rotate(360deg) translateX(var(--r, 90px)) rotate(-360deg);} }
    @keyframes gdlPop { 0% { transform: translateY(12px) scale(.97); opacity: 0; } 100% { transform: none; opacity: 1; } }
    @keyframes gdlGlow { 0%,100% { box-shadow: 0 0 0 0 rgba(232,160,32,.0);} 50% { box-shadow: 0 0 18px 2px rgba(232,160,32,.3);} }
    .gdl-card { display: flex; align-items: center; gap: 14px; background: white; border-radius: 16px; padding: 14px 16px;
      border: 1px solid ${V2.borderSoft}; box-shadow: 0 1px 8px rgba(26,74,10,.07); }
    .gdl-card.fresh { animation: gdlPop .6s ease-out both, gdlGlow 2.4s ease-in-out 1; border-color: ${V2.borderGold}; }
    .gdl-av { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; background: #e6f2dc; flex: none;
      display: flex; align-items: center; justify-content: center; font-size: 24px; }
    .gdl-stage::after { content:""; position:absolute; inset:0; pointer-events:none;
      background: radial-gradient(circle at 20% 110%, rgba(125,200,50,.22), transparent 45%), radial-gradient(circle at 85% -10%, rgba(249,208,107,.18), transparent 40%); }
    .gdl-big { text-shadow: 0 2px 6px rgba(0,0,0,.45); }
    .gdl-live { display:inline-flex; align-items:center; gap:8px; margin-bottom:12px; padding:5px 14px; border-radius:99px; font-size:11px; font-weight:800; letter-spacing:.18em; text-transform:uppercase;
      background:rgba(0,0,0,.35); border:1px solid rgba(255,255,255,.4); color:#fffdf0; }
    .gdl-dot { width:9px; height:9px; border-radius:50%; background:#ff5a4d; animation:gdlPulse 2.6s ease-in-out infinite; }
    @keyframes gdlPulse { 0%,100% { opacity:1;} 50% { opacity:.45;} }
    .gdl-tick { display:inline-block; animation:gdlTick 1s ease-out; }
    @keyframes gdlTick { 0% { transform:scale(1.1); opacity:.5; } 100% { transform:scale(1); opacity:1; } }
    .gdl-prize { width:clamp(110px,26vw,170px); height:clamp(110px,26vw,170px); object-fit:contain; margin:6px auto 0; display:block;
      filter:drop-shadow(0 0 12px rgba(249,208,107,.35)); animation:gdlPop .7s ease-out both; }
    .gdl-name { animation:gdlPop .6s ease-out both; text-shadow:0 0 12px rgba(249,208,107,.25); }
    .gdl-conf { position:absolute; inset:0; pointer-events:none; overflow:hidden; }
    .gdl-conf i { position:absolute; top:-14px; width:9px; height:15px; border-radius:2px; animation:gdlFall var(--d) ease-out var(--dl) 1 both; }
    @keyframes gdlFall { 0% { transform:translateY(0) rotate(var(--r)); opacity:.9; } 100% { transform:translateY(380px) rotate(calc(var(--r) + 240deg)); opacity:0; } }
    .gdl-spin { width:clamp(90px,20vw,130px); height:auto; display:block; margin:0 auto; animation:gdlTumble 9s linear infinite; filter:drop-shadow(0 0 10px rgba(125,200,50,.35)); }
    @keyframes gdlTumble { to { transform:rotate(360deg); } }
    .gdl-crowd { position:absolute; bottom:0; width:clamp(190px,31%,300px); pointer-events:none; z-index:1; }
    .gdl-crowd img { position:absolute; bottom:0; left:0; width:100%; height:auto; transition:opacity .25s ease; }
    .gdl-crowd img + img { position:relative; }
    .gdl-crowd.l { left:0; } .gdl-crowd.r { right:0; }
    @media (max-width: 640px) { .gdl-crowd { display:none; } .gdl-stage { padding-bottom:70px; } }
    .gdl-card.top { border-color:${V2.borderGold}; background:linear-gradient(180deg,#fffbea,#fff); }
    .gdl-card img.gdl-pz { width:52px; height:52px; object-fit:contain; flex:none; }
    @media (prefers-reduced-motion: reduce) { .gdl-conf, .gdl-dot, .gdl-spin, .gdl-prize, .gdl-name, .gdl-tick { animation: none !important; }
      .gdl-chip, .gdl-swirl, .gdl-card.fresh { animation: none !important; } }
  `;

  const Stage = () => {
    if (!data && !err) return <div className="gdl-stage"><div className="gdl-sub">Loading…</div></div>;
    if (err && !data) return <div className="gdl-stage"><div className="gdl-sub">Couldn't reach the draw. Retrying…</div></div>;
    if (phase === "none") return (
      <div className="gdl-stage"><img className="gdl-spin" src="/wheel/grass-tickets.png" alt="" style={{ animation:"none", opacity:.85 }} />
        <div className="gdl-big" style={{ fontSize: "clamp(28px,7vw,48px)", marginTop: 10 }}>No live draw right now</div>
        <div className="gdl-sub">We'll announce the next one. Keep earning tickets.</div></div>);
    const chips = (pool.length ? pool : []).slice(0, 36);
    return (
      <div className="gdl-stage">
        {phase !== "revealing" && phase !== "done" && (
          <div className="gdl-chips" aria-hidden="true">
            {chips.map((u, i) => (
              <span key={u} className="gdl-chip" style={{ left: `${i % 2 ? 3 + ((i * 7) % 17) : 74 + ((i * 5) % 17)}%`, top: `${(i * 53) % 70}%`, "--d": `${7 + (i % 5)}s`, "--dl": `${-(i % 7)}s` }}>@{u}</span>
            ))}
          </div>)}
        {["scheduled","countdown","intro","revealing","done"].includes(phase) && ["l","r"].map((side) => {
          const dir = side === "l" ? "left" : "right";
          return (
            <div key={side} className={`gdl-crowd ${side}`} aria-hidden="true">
              <img src={`/draw/crowd-cheer-${dir}.webp`} alt="" style={{ opacity: cheer || phase === "done" ? 1 : 0 }} />
              <img src={`/draw/crowd-watch-${dir}.webp`} alt="" style={{ opacity: cheer || phase === "done" ? 0 : 1 }} />
            </div>);
        })}
        <div style={{ position: "relative", zIndex: 2 }}>
          <div className="gdl-live">{phase === "done" ? "Draw complete" : ["intro","revealing","countdown"].includes(phase) ? <><span className="gdl-dot" />Live now</> : "Coming up"}</div>
          <div className="gdl-title">{data.title}</div>
          {phase === "scheduled" && (<>
            <div className="gdl-big">{untilStart != null ? fmtClock(untilStart) : "Soon"}</div>
            <div className="gdl-sub">{untilStart != null && untilStart > 0 ? "until the draw goes live" : "Starting any moment"}</div></>)}
          {phase === "countdown" && (<>
            <div className="gdl-big gdl-tick" key={Math.max(1, Math.ceil((untilGo ?? 0) / 1000))} style={{ fontSize:"clamp(80px,22vw,160px)" }}>{Math.max(1, Math.ceil((untilGo ?? 0) / 1000))}</div>
            <div className="gdl-sub">Get ready</div></>)}
          {phase === "intro" && (<>
            <img className="gdl-spin" src="/wheel/grass-tickets.png" alt="" />
            <div className="gdl-big" style={{ fontSize: "clamp(30px,8vw,56px)", marginTop: 8 }}>Drawing…</div>
            <div className="gdl-sub">{data.total} winner{data.total === 1 ? "" : "s"} to be revealed</div></>)}
          {phase === "revealing" && last && (<>
            <div className="gdl-sub">Reveal {last.n} of {data.total}</div>
            <div className="gdl-conf" key={`c${last.n}`} aria-hidden="true">
              {CONFETTI.slice(0, 24).map((c, i) => <i key={i} style={{ left: `${c.l}%`, background: c.c, "--d": `${c.d}s`, "--dl": `${c.dl}s`, "--r": `${c.r}deg` }} />)}</div>
            <img key={`p${last.n}`} className="gdl-prize" src={prizeArt(last.prize_type)} alt="" />
            <div key={`n${last.n}`} className="gdl-big gdl-name" style={{ fontSize: "clamp(30px,8vw,64px)", marginTop: 10, wordBreak: "break-word" }}>@{last.username}</div>
            <div style={{ fontSize: 22, marginTop: 10, fontWeight: 700, color: "#f9d06b" }}>{last.prize}</div>
            {last.chance_pct != null && <div className="gdl-sub">Held {last.entries} entries · {last.chance_pct}% of the pool</div>}</>)}
          {phase === "done" && (<>
            <div className="gdl-conf" aria-hidden="true">{CONFETTI.slice(0, 24).map((c, i) => <i key={i} style={{ left: `${c.l}%`, background: c.c, "--d": `${c.d + 1}s`, "--dl": `${c.dl}s`, "--r": `${c.r}deg` }} />)}</div>
            <img className="gdl-prize" src="/draw/wago-cheer.webp" alt="" style={{ width: "clamp(120px,24vw,190px)", height: "auto", maxHeight: 230 }} />
            <div className="gdl-big" style={{ fontSize: "clamp(32px,8vw,60px)", marginTop: 8 }}>Congratulations!</div>
            <div className="gdl-sub">{data.total} winners · see the full list below</div></>)}
        </div>
      </div>);
  };

  return (
    <>
      <Head>
        <title>Grass Draw Live | Proof of Grass</title>
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <meta name="description" content="Watch the Proof of Grass Grass Draw winners revealed live." />
      </Head>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div style={{ minHeight: "100vh", background: "linear-gradient(180deg,#d4ecf7 0%,#e8f4fd 30%,#f0f8ee 100%)", fontFamily: V2.fontSans }}>
        <nav style={{ position: "sticky", top: 0, zIndex: 200, height: 64, display: "flex", alignItems: "center",
          padding: "0 clamp(14px,4vw,40px)", gap: 20, background: "rgba(255,255,255,0.95)", backdropFilter: "blur(20px)",
          borderBottom: `1px solid ${V2.borderSoft}`, boxShadow: "0 2px 16px rgba(26,74,10,0.07)" }}>
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", flexShrink: 0 }}>
            <img src="/touchgrass-transparent.png" alt="" style={{ width: 36, height: 36, objectFit: "contain" }} />
            <span style={{ fontFamily: V2.fontSans, fontSize: 16, fontWeight: 800, color: V2.forestGreen }}>
              Touch Grass <span style={{ fontWeight: 400, opacity: 0.5 }}>| Proof of Grass</span>
            </span>
          </Link>
          <SiteLinks />
          <div className="sm-spacer" />
          <SiteMobileMenu />
        </nav>
        <div className="gdl-wrap">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, gap: 10, flexWrap: "wrap" }}>
            <h1 style={{ fontFamily: V2.fontSerif, color: V2.forestGreen, fontSize: "clamp(26px,5vw,38px)", margin: 0 }}>Grass Draw Live</h1>
            <Link href="/grass-draw" style={{ ...V2Styles.btnSecondary, fontSize: 13, padding: "8px 16px", textDecoration: "none" }}>← My entries</Link>
          </div>
          {Stage()}
          {winners.length > 0 && (
            <div style={{ marginTop: 22 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".1em", textTransform: "uppercase", color: V2.midGray, marginBottom: 10 }}>
                Winners so far ({winners.length}/{data.total})
              </div>
              <div style={{ display: "grid", gap: 10 }}>
                {[...winners].reverse().map((w) => (
                  <div key={w.n} className={`gdl-card${w.n === fresh && phase === "revealing" ? " fresh" : ""}${w.prize_type === "nft" ? " top" : ""}`}>
                    {w.avatar_url ? <img className="gdl-av" src={w.avatar_url} alt="" /> : <img className="gdl-pz" src={prizeArt(w.prize_type)} alt="" />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Link href={`/u/${w.username}`} style={{ fontWeight: 700, color: V2.forestGreen, textDecoration: "none", wordBreak: "break-word" }}>@{w.username}</Link>
                      <div style={{ fontSize: 13, color: V2.forestLight }}>{w.prize}</div>
                      {viewer && viewer === String(w.username).toLowerCase() && (
                        <Link href={`/grass-draw/winner/${w.username}`} style={{ display: "inline-block", marginTop: 6, fontSize: 12, fontWeight: 800, color: V2.forestGreen, background: "#f9d06b", borderRadius: 999, padding: "6px 12px", textDecoration: "none" }}><Ico inline n="🎉" size={18} />Share your win</Link>
                      )}
                    </div>
                    {w.chance_pct != null && <div style={{ textAlign: "right", fontSize: 12, color: V2.midGray, fontWeight: 700 }}>{w.chance_pct}%<br />of pool</div>}
                  </div>))}
              </div>
            </div>)}
          <p style={{ marginTop: 26, fontSize: 12, color: V2.midGray, textAlign: "center", lineHeight: 1.6 }}>
            Winners are drawn by weighted random selection from the entries each person earned this cycle. The result is fixed before the show starts; this page reveals it live.
          </p>
        </div>
      </div>
    </>
  );
}
