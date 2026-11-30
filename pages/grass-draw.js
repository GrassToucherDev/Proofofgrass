// pages/grass-draw.js — V2 Grass Draw (Mockup Match)
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Head from "next/head";
import OgMeta, { SITE_URL } from "../components/OgMeta";
import { supabase } from "../utils/supabase";
import { V2, V2Styles, V2GlobalCSS } from "../utils/v2Theme";

import { SiteLinks, SiteMobileMenu } from "../components/SiteMenu";
import Ico from "../components/Ico";
function normalizeUsername(v) {
  return String(v ?? "").replace(/@/g, "").toLowerCase().trim();
}

// ── Streak multiplier config (single source of truth) ────────────────────────
const MULTIPLIERS = [
  { day:14,  mult:1.15 },
  { day:30,  mult:1.30 },
  { day:50,  mult:1.50 },
  { day:100, mult:1.75 },
  { day:200, mult:2.00 },
];

function getMultiplier(streak) {
  const tier = [...MULTIPLIERS].reverse().find(m => streak >= m.day);
  return tier ? tier.mult : 1.00;
}

// ── Sub-components ────────────────────────────────────────────────────────────
function Skel({ w="100%", h=16, r=8 }) {
  return <div style={{ width:w, height:h, borderRadius:r,
    background:"linear-gradient(90deg,rgba(200,220,190,0.3) 0%,rgba(220,235,210,0.5) 50%,rgba(200,220,190,0.3) 100%)",
    backgroundSize:"200% 100%", animation:"v2Shimmer 1.4s ease-in-out infinite" }} />;
}

// Art for the draw page (falls back to the emoji if an image is missing)
const ART = {
  score:   "/badges/grass-score-2.png",
  shield:  "/wheel/shield.png",
  pack:    "/wheel/pack-retro-covers.png",
  nft:     "/wheel/nft.png",
  proofs:  "/badges/proofs-2.png",
  tickets: "/wheel/grass-tickets.png",
  streak:  "/badges/streak-3.png",
  token:   "/wheel/token.png",
  winner:  "/badges/draw-winner-1.png",
};
function GdArt({ icon, size, inline }) {
  if (typeof icon === "string" && icon.startsWith("/")) {
    return <img src={icon} alt="" width={size} height={size} draggable={false}
      style={{ width:size, height:size, objectFit:"contain", display:"block", margin:inline ? 0 : "0 auto", flexShrink:0 }} />;
  }
  return <span style={{ fontSize:Math.round(size*0.62), lineHeight:1 }}>{icon}</span>;
}

// Live countdown to the end of the cycle (draw day), ticks every second
function Countdown({ endsAt }) {
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(Date.now()); const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  if (!endsAt || now === null) return null;
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  const s = Math.floor(ms / 1000);
  const parts = [["Days", Math.floor(s / 86400)], ["Hours", Math.floor((s % 86400) / 3600)], ["Min", Math.floor((s % 3600) / 60)], ["Sec", s % 60]];
  return (
    <div className="gd-cd" role="timer" aria-label="Time until the draw">
      {parts.map(([l, v]) => (
        <div key={l} className="gd-cd-tile">
          <div className="gd-cd-num">{String(v).padStart(2, "0")}</div>
          <div className="gd-cd-lab">{l}</div>
        </div>
      ))}
    </div>
  );
}

// Profile picture for the podium (falls back to the sprout badge, then to the initial)
function PodiumPfp({ url, name, size, ring }) {
  const [bad, setBad] = useState(false);
  const box = { width:size, height:size, borderRadius:"50%", margin:"0 auto", border:`3px solid ${ring}`, boxShadow:`0 4px 14px rgba(26,74,10,.2)`, background:"#e6f2dc", overflow:"hidden", display:"flex", alignItems:"center", justifyContent:"center" };
  return (
    <div style={box}>
      {url && !bad
        ? <img src={url} alt="" onError={() => setBad(true)} style={{ width:"100%", height:"100%", objectFit:"cover", display:"block" }} />
        : <img src="/touchgrass-transparent.png" alt="" style={{ width:"70%", height:"70%", objectFit:"contain" }} />}
    </div>
  );
}

function StatCard({ icon, value, label, sub, accent, loading }) {
  return (
    <div style={{ flex:1, minWidth:0, textAlign:"center", padding:"16px 10px",
      background:"white", borderRadius:14, border:`1px solid ${V2.borderSoft}`,
      boxShadow:"0 1px 8px rgba(26,74,10,0.06)" }}>
      <div style={{ marginBottom:6 }}><GdArt icon={icon} size={36} /></div>
      {loading ? <Skel h={28} r={4} w="60%" /> : (
        <div style={{ fontFamily:V2.fontSerif, fontSize:"clamp(22px,3vw,32px)",
          fontWeight:700, color:accent||V2.forestGreen, lineHeight:1, marginBottom:4 }}>
          {value}
        </div>
      )}
      <div style={{ fontSize:10, fontWeight:700, letterSpacing:"0.1em",
        textTransform:"uppercase", color:V2.midGray, marginBottom:sub?4:0 }}>{label}</div>
      {sub && <div style={{ fontSize:11, fontWeight:600, color:V2.grassGreen }}>{sub}</div>}
    </div>
  );
}

function RewardCard({ icon, name, desc, winners, accent, isNFT, i = 0 }) {
  return (
    <div className={`gd-reward gd-rise${isNFT ? " gold" : ""}`} style={{ "--glow": isNFT ? "rgba(232,160,32,.38)" : "rgba(125,200,50,.3)", animationDelay:`${i * 90}ms`, background:"white", borderRadius:16, padding:"20px 16px",
      border:`1.5px solid ${accent||V2.borderSoft}`,
      boxShadow:"0 2px 16px rgba(26,74,10,0.08)",
      display:"flex", flexDirection:"column", alignItems:"center",
      textAlign:"center", gap:10, flex:1, minWidth:0 }}>
      <div className="gd-art" style={{ lineHeight:1, position:"relative" }}><GdArt icon={icon} size={88} /></div>
      <div style={{ fontSize:15, fontWeight:800, color:V2.forestGreen }}>{name}</div>
      <div style={{ fontSize:12, color:V2.textMuted, lineHeight:1.5 }}>{desc}</div>
      <div style={{ marginTop:"auto", fontSize:13, fontWeight:700,
        color:isNFT?V2.gold:V2.grassGreen,
        background:isNFT?"rgba(200,168,75,0.1)":"rgba(125,200,50,0.1)",
        border:`1px solid ${isNFT?V2.borderGold:V2.borderGreen}`,
        borderRadius:20, padding:"4px 14px" }}>
        {winners}
      </div>
    </div>
  );
}

function HowItWorksStep({ num, icon, title, desc, aside }) {
  return (
    <div style={{ display:"flex", gap:16, padding:"20px 0",
      borderBottom:`1px solid ${V2.borderSoft}`, alignItems:"flex-start" }}>
      <div style={{ width:36, height:36, borderRadius:10, flexShrink:0,
        background:V2.grassGreen, color:"white", fontSize:16, fontWeight:800,
        display:"flex", alignItems:"center", justifyContent:"center" }}>{num}</div>
      <div style={{ flexShrink:0, width:48 }}><GdArt icon={icon} size={48} /></div>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:15, fontWeight:700, color:V2.forestGreen, marginBottom:6 }}>{title}</div>
        <div style={{ fontSize:13, color:V2.textMuted, lineHeight:1.6 }}>{desc}</div>
      </div>
      {aside && (
        <div style={{ flexShrink:0, width:280 }}>{aside}</div>
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function GrassDraw() {
  const [liveShow, setLiveShow] = useState(null);
  useEffect(() => {
    let on = true;
    fetch("/api/grass-draw/live").then(r => r.json()).then(j => { if (on && j && j.phase && j.phase !== "none") setLiveShow(j); }).catch(() => {});
    return () => { on = false; };
  }, []);
  const [rawUsername, setRawUsername] = useState("");
  const [cycle,       setCycle]       = useState(null);
  const [totals,      setTotals]      = useState(null);
  const [streak,      setStreak]      = useState(0);
  const [entries,     setEntries]     = useState([]);
  const [lbData,      setLbData]      = useState([]);
  const [lbLoading,   setLbLoading]   = useState(false);
  const [avatars,     setAvatars]     = useState({});
  const [loading,     setLoading]     = useState(false);
  const [searched,    setSearched]    = useState(false);
  const [error,       setError]       = useState("");
  const [walletOk,    setWalletOk]    = useState(false);
  const [rewards,     setRewards]     = useState([]);

  const username = normalizeUsername(rawUsername);

  // Public wins for the signed-in username (only revealed wins come back) -> "share your win" banner
  const [myWins, setMyWins] = useState([]);
  useEffect(() => {
    if (!username) { setMyWins([]); return; }
    let dead = false;
    fetch(`/api/grass-draw/wins?username=${encodeURIComponent(username)}`).then(r => r.json())
      .then(j => { if (!dead) setMyWins(j.wins || []); }).catch(() => {});
    return () => { dead = true; };
  }, [username]);

  // Load active cycle on mount
  useEffect(() => {
    (async () => {
      const saved = typeof window !== "undefined" ? localStorage.getItem("pog_username") : null;
      if (saved) setRawUsername(normalizeUsername(saved));

      const { data: cycleData } = await supabase
        .from("grass_draw_cycles")
        .select("id,name,starts_at,ends_at,status")
        .eq("status", "active")
        .lte("starts_at", new Date().toISOString())
        .gte("ends_at", new Date().toISOString())
        .single();
      setCycle(cycleData || null);

      if (cycleData) {
        const { data: rewardData } = await supabase
          .from("grass_draw_rewards")
          .select("id,cycle_id,reward_type,quantity,reward_value,draw_order,description")
          .eq("cycle_id", cycleData.id)
          .order("draw_order", { ascending: true });
        setRewards(rewardData || []);
      }
    })();
  }, []);

  const fetchUserData = useCallback(async () => {
    if (!username || !cycle) return;
    setLoading(true); setError("");
    try {
      const [totalsRes, streakRes, entriesRes, profileRes] = await Promise.all([
        supabase.from("grass_draw_user_totals")
          .select("cycle_id,username,proof_entries,total_bonus_entries,active_bonus_entries,pending_bonus_entries,total_active_entries,proof_day_count,eligible,disqualified").eq("cycle_id", cycle.id).ilike("username", username).maybeSingle(),
        supabase.from("Streaks")
          .select("current_streak").ilike("username", username).maybeSingle(),
        supabase.from("grass_draw_entries")
          .select("id,cycle_id,username,entry_type,created_at").eq("cycle_id", cycle.id).ilike("username", username)
          .order("created_at", { ascending: false }).limit(20),
        fetch(`/api/profile/wallet-status?username=${encodeURIComponent(username)}`)
          .then(r => r.json()).then(w => ({ data: { linked: !!w.linked } })).catch(() => ({ data: null })),
      ]);
      if (!totalsRes.data && !streakRes.data) {
        setError("Username not found. Check the spelling and try again.");
      } else {
        setTotals(totalsRes.data || null);
        setStreak(streakRes.data?.current_streak || 0);
        setEntries(entriesRes.data || []);

        setWalletOk(!!profileRes.data?.linked);
      }
    } catch(e) { setError("Failed to load data. Try again."); }
    setLoading(false); setSearched(true);
  }, [username, cycle]);

  // Load leaderboard whenever cycle is available
  useEffect(()=>{
    if(!cycle || !cycle.id){ setLbLoading(false); return; }
    setLbLoading(true);
    supabase.from('grass_draw_user_totals')
      .select('username,total_active_entries,proof_entries,active_bonus_entries')
      .eq('cycle_id', cycle.id)
      .order('total_active_entries', { ascending:false })
      .limit(20)
      .then(({data})=>{
        setLbData(data||[]); setLbLoading(false);
        const top = (data||[]).slice(0,3).map(r=>r.username).filter(Boolean);
        if (top.length) supabase.from("Profiles").select("username,avatar_url").in("username", top)
          .then(({data:pr})=>{ const m={}; (pr||[]).forEach(x=>{ if(x.avatar_url) m[String(x.username).toLowerCase()]=x.avatar_url; }); setAvatars(m); })
          .catch(()=>{});
      })
      .catch(()=>setLbLoading(false));
  },[cycle]);

  // Look up the saved user's entries automatically once the cycle has loaded
  const autoLooked = useRef(false);
  useEffect(() => {
    if (autoLooked.current || !cycle || !username) return;
    autoLooked.current = true;
    fetchUserData();
  }, [cycle, username, fetchUserData]);

  const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric" }) : "";
  const multiplier = getMultiplier(streak);

  const css = V2GlobalCSS + `
    .gd-reward-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; }
    .gd-stats-row { display:flex; gap:10px; }
    .gd-cd-head { font-size:12px; font-weight:800; letter-spacing:.14em; text-transform:uppercase; color:${V2.grassGreen}; margin-bottom:10px; }
    .gd-cd { display:flex; gap:10px; }
    .gd-cd-tile { min-width:68px; padding:12px 10px 9px; text-align:center; border-radius:14px; color:#f3ffe6;
      background:linear-gradient(160deg,#1f5c10,#0d2a05); box-shadow:0 6px 18px rgba(13,42,5,.28), inset 0 1px 0 rgba(255,255,255,.15); }
    .gd-cd-num { font-family:${V2.fontSerif}; font-weight:700; font-size:clamp(26px,5vw,38px); line-height:1; font-variant-numeric:tabular-nums; }
    .gd-cd-lab { margin-top:5px; font-size:10px; font-weight:700; letter-spacing:.14em; text-transform:uppercase; opacity:.7; }
    .gd-cd-range { margin-top:12px; font-size:12px; font-weight:600; color:${V2.forestGreen}; opacity:.75; }
    @keyframes gdRise { from { opacity:0; transform:translateY(18px); } to { opacity:1; transform:none; } }
    @keyframes gdGold { 0%,100% { box-shadow:0 2px 16px rgba(200,168,75,.18); } 50% { box-shadow:0 4px 30px rgba(200,168,75,.5); } }
    @keyframes gdBob { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-5px); } }
    .gd-rise { animation:gdRise .6s cubic-bezier(.2,.8,.3,1) both; }
    .gd-reward { position:relative; overflow:hidden; transition:transform .2s, box-shadow .2s; }
    .gd-reward:hover { transform:translateY(-4px); box-shadow:0 10px 30px rgba(26,74,10,.16) !important; }
    .gd-reward .gd-art { animation:gdBob 4.5s ease-in-out infinite; }
    .gd-reward::before { content:""; position:absolute; left:50%; top:46px; width:150px; height:150px; transform:translateX(-50%);
      background:radial-gradient(circle, var(--glow,rgba(125,200,50,.3)) 0%, transparent 68%); pointer-events:none; }
    .gd-reward.gold { background:linear-gradient(180deg,#fffbea,#fff) !important; animation:gdGold 3.2s ease-in-out infinite; }
    .gd-ticket { position:relative; border-radius:22px; overflow:hidden; background:white; border:1px solid ${V2.borderSoft}; box-shadow:0 8px 32px rgba(26,74,10,.14); margin-bottom:20px; }
    .gd-ticket-top { display:flex; align-items:center; gap:18px; flex-wrap:wrap; padding:22px 24px; color:#f3ffe6;
      background:radial-gradient(circle at 15% 0%,#2f7a18 0%,#0d2a05 75%); }
    .gd-ticket-total { font-family:${V2.fontSerif}; font-weight:700; font-size:clamp(52px,9vw,80px); line-height:1; }
    .gd-ticket-lab { font-size:11px; font-weight:700; letter-spacing:.16em; text-transform:uppercase; opacity:.75; margin-top:6px; }
    .gd-ticket-body { padding:18px 24px 22px; position:relative; }
    .gd-ticket-body::before { content:""; position:absolute; left:14px; right:14px; top:0; border-top:2px dashed ${V2.borderSoft}; }
    .gd-notch { position:absolute; top:-1px; width:22px; height:22px; border-radius:50%; background:#e8f4fd; transform:translateY(-50%); }
    .gd-pod { display:grid; grid-template-columns:1fr 1.15fr 1fr; gap:10px; align-items:end; padding:22px 20px 6px; }
    .gd-pod-col { text-align:center; min-width:0; }
    .gd-pod-name { font-size:13px; font-weight:700; color:${V2.forestGreen}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin:6px 0 2px; }
    .gd-pod-block { border-radius:12px 12px 0 0; padding:10px 4px 12px; color:#fff; font-family:${V2.fontSerif}; font-weight:700; font-size:22px; }
    .gd-pod-block small { display:block; font-family:${V2.fontSans}; font-size:9px; letter-spacing:.1em; text-transform:uppercase; opacity:.85; font-weight:700; }
    @media (prefers-reduced-motion: reduce) { .gd-rise, .gd-reward .gd-art, .gd-reward.gold { animation:none !important; } }
    @media(max-width:600px) { .gd-cd { gap:6px; } .gd-cd-tile { min-width:0; flex:1; padding:10px 4px 8px; } .gd-ticket-top { padding:18px; } .gd-ticket-body { padding:16px 14px 18px; } .gd-pod { padding:16px 8px 4px; gap:6px; } }
    @media(max-width:900px) { .gd-reward-grid { grid-template-columns:repeat(2,1fr) !important; } }
    @media(max-width:600px) {
      .gd-reward-grid { grid-template-columns:repeat(2,1fr) !important; }
      /* Centre the big total and the lookup button on phones */
      .gd-total { flex:1 1 100% !important; text-align:center; }
      .gd-check-btn { flex:1 1 100% !important; justify-content:center; text-align:center; }
      /* Stat cards go full width under the big total and sit 2x2, instead of four slivers beside it */
      .gd-stats-row { flex:1 1 100% !important; flex-wrap:wrap; }
      .gd-stats-row > div { flex:1 1 calc(50% - 5px) !important; min-width:calc(50% - 5px); box-sizing:border-box; }
      .gd-how-aside { display:none !important; }
    }
  `;

  // Reward card definitions from DB or fallback
  const rewardCards = rewards.length > 0 ? rewards.map(r => ({
    icon: r.reward_type==="grass_score"?ART.score:r.reward_type==="shield"?ART.shield:r.reward_type==="profile_pack"?ART.pack:ART.nft,
    name: r.reward_type==="grass_score"?"Grass Score Boost":r.reward_type==="shield"?"Streak Shield":r.reward_type==="profile_pack"?"Profile Pack":"NFT",
    desc: r.reward_type==="grass_score"?`+${r.reward_value?.amount||250} Grass Score`:r.reward_type==="shield"?"Protects your streak":r.reward_type==="profile_pack"?`${r.reward_value?.eligible_packs?.length||4} packs to choose from`:"Screen Touchers & more",
    winners: r.quantity>0?`${r.quantity} winners`:"Admin set",
    accent: r.reward_type==="nft"?V2.borderGold:V2.borderGreen,
    isNFT: r.reward_type==="nft",
  })) : [
    { icon:ART.score, name:"Grass Score Boost", desc:"+250 Grass Score",    winners:"10 winners", accent:V2.borderGreen,  isNFT:false },
    { icon:ART.shield, name:"Streak Shield",      desc:"Protects your streak", winners:"5 winners",  accent:V2.borderGreen,  isNFT:false },
    { icon:ART.pack, name:"Profile Pack",       desc:"Exclusive cosmetics",  winners:"5 winners",  accent:V2.borderGreen,  isNFT:false },
    { icon:ART.nft, name:"NFT",               desc:"Screen Touchers & more",winners:"Admin set", accent:V2.borderGold,   isNFT:true  },
  ];

  return (
    <>
      <Head>
        <title>Grass Draw | Proof of Grass</title>
        <meta name="description" content="Earn Grass Tickets and win monthly rewards in the Proof of Grass Draw." />
        <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
      </Head>
      <OgMeta title="Grass Draw | Proof of Grass" description="Every proof earns tickets in the monthly Grass Draw. Build your streak, win real prizes." url={`${SITE_URL}/grass-draw`} />
      <style dangerouslySetInnerHTML={{ __html:css }} />

      <div style={{ minHeight:"100vh", background:"linear-gradient(180deg,#d4ecf7 0%,#e8f4fd 30%,#f0f8ee 100%)" }}>
        {liveShow && (
          <Link href="/grass-draw/live" style={{ display:"block", textAlign:"center", padding:"12px 16px", textDecoration:"none",
            background:"linear-gradient(90deg,#0d2a05,#2d6b1a)", color:"#f3ffe6", fontWeight:700, fontSize:14 }}>
            {liveShow.phase === "done" ? "See the winners from the live draw →"
              : ["intro","revealing"].includes(liveShow.phase) ? "LIVE NOW: watch the Grass Draw →"
              : "A live Grass Draw is coming up: watch it here →"}
          </Link>
        )}

        {myWins.length > 0 && (
          <Link href={`/grass-draw/winner/${username}`} style={{ display:"block", textAlign:"center", padding:"12px 16px", textDecoration:"none",
            background:"linear-gradient(90deg,#f6b93b,#f9d06b)", color:"#0d2a05", fontWeight:800, fontSize:14 }}>
            You won {myWins[0].prize}! Share your win →
          </Link>
        )}

        {/* ── NAV ────────────────────────────────────────────────────────── */}
        <nav style={{ position:"sticky", top:0, zIndex:200, height:64,
          display:"flex", alignItems:"center", padding:"0 clamp(14px,4vw,40px)", gap:20,
          background:"rgba(255,255,255,0.95)", backdropFilter:"blur(20px)",
          borderBottom:`1px solid ${V2.borderSoft}`,
          boxShadow:"0 2px 16px rgba(26,74,10,0.07)" }}>
          <Link href="/" style={{ display:"flex", alignItems:"center", gap:10, textDecoration:"none", flexShrink:0 }}>
            <img src="/touchgrass-transparent.png" alt="" style={{ width:36, height:36, objectFit:"contain" }} />
            <span style={{ fontFamily:V2.fontSans, fontSize:16, fontWeight:800, color:V2.forestGreen }}>
              Touch Grass <span className="gd-logo-sub" style={{ fontWeight:400, opacity:0.5 }}>| Proof of Grass</span>
            </span>
          </Link>
          <style>{`@media(max-width:1100px){.gd-dash{display:none!important}} @media(max-width:560px){.gd-logo-sub{display:none}.gd-user{display:none!important}}`}</style>
          <SiteLinks username={username} />
          <div style={{ marginLeft:"auto", display:"flex", gap:8, alignItems:"center" }}>
            {username && (
              <div className="gd-user" style={{ display:"flex", alignItems:"center", gap:8, background:"white",
                border:`1px solid ${V2.borderSoft}`, borderRadius:20, padding:"6px 14px",
                boxShadow:"0 1px 6px rgba(26,74,10,0.06)" }}>
                <span style={{ fontSize:16 }}><Ico n="🌿" size={22} /></span>
                <span style={{ fontSize:13, fontWeight:600, color:V2.forestGreen }}>@{username}</span>
              </div>
            )}
            <Link href="/" className="gd-dash" style={{ fontSize:12, color:V2.grassGreen, textDecoration:"none",
              padding:"8px 16px", borderRadius:20, border:`1px solid ${V2.borderGreen}`,
              background:"rgba(125,200,50,0.06)", fontWeight:600 }}>
              Dashboard
            </Link>
            <SiteMobileMenu username={username} />
          </div>
        </nav>

        {/* ── HERO ─────────────────────────────────────────────────────────── */}
        <div style={{ position:"relative", overflow:"hidden", minHeight:280,
          background:"linear-gradient(160deg,#c5e3f7 0%,#d8f0e8 60%,#e8f4fd 100%)",
          padding:"40px clamp(14px,4vw,48px) 48px" }}>

          {/* Grass Draw banner image */}
          <div style={{ position:"absolute", inset:0, pointerEvents:"none" }}>
            <img src="/raffle_draw.png" alt=""
              style={{ width:"100%", height:"100%", objectFit:"cover", objectPosition:"center" }} />
          </div>
          {/* Overlay so text stays readable */}
          <div style={{ position:"absolute", inset:0, pointerEvents:"none",
            background:"linear-gradient(90deg,rgba(197,227,247,0.95) 0%,rgba(197,227,247,0.80) 55%,rgba(197,227,247,0.15) 100%)" }} />

          {/* Left content */}
          <div style={{ position:"relative", maxWidth:520 }}>
            {/* Monthly Draw badge */}
            <div style={{ display:"inline-flex", alignItems:"center", gap:8, marginBottom:16,
              background:"rgba(255,255,255,0.85)", border:`1px solid ${V2.borderGreen}`,
              borderRadius:20, padding:"6px 16px", backdropFilter:"blur(8px)" }}>
              <span style={{ fontSize:16 }}><Ico n="🌿" size={22} /></span>
              <span style={{ fontSize:12, fontWeight:700, letterSpacing:"0.1em",
                textTransform:"uppercase", color:V2.grassGreen }}>Monthly Draw</span>
            </div>

            <h1 style={{ fontFamily:V2.fontSans, fontWeight:900,
              fontSize:"clamp(36px,6vw,64px)", color:V2.forestGreen,
              lineHeight:1, marginBottom:12 }}>The Grass Draw</h1>

            <p style={{ fontSize:15, color:V2.textBody, lineHeight:1.6, marginBottom:24, maxWidth:400 }}>
              Earn Grass Tickets through activity and win monthly rewards.
            </p>

            {/* Cycle dates + live countdown */}
            <div className="gd-cd-head">{cycle ? `Draw closes ${fmtDate(cycle.ends_at)}` : "Loading cycle…"}</div>
            {cycle && <Countdown endsAt={cycle.ends_at} />}
            {cycle && <div className="gd-cd-range">{fmtDate(cycle.starts_at)} – {fmtDate(cycle.ends_at)}</div>}
          </div>
        </div>

        {/* ── MAIN CONTENT ─────────────────────────────────────────────────── */}
        <div style={{ maxWidth:960, margin:"0 auto", padding:"24px clamp(14px,4vw,24px) 80px" }}>

          {/* ── USERNAME LOOKUP ───────────────────────────────────────────── */}
          <div style={{ background:"white", borderRadius:20, padding:"20px",
            boxShadow:"0 4px 24px rgba(26,74,10,0.10)", border:`1px solid ${V2.borderSoft}`,
            marginBottom:20 }}>
            <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
              <div style={{ flex:1, minWidth:200, display:"flex", alignItems:"center", gap:10,
                background:"rgba(125,200,50,0.04)", border:`1.5px solid ${V2.borderSoft}`,
                borderRadius:12, padding:"12px 16px" }}>
                <span style={{ fontSize:18, color:V2.midGray }}><Ico n="👤" size={22} /></span>
                <input
                  value={rawUsername}
                  onChange={e => setRawUsername(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && fetchUserData()}
                  placeholder="Enter your username"
                  style={{ flex:1, border:"none", outline:"none", fontSize:15,
                    color:V2.forestGreen, background:"transparent", fontFamily:V2.fontSans }}
                />
              </div>
              <button className="gd-check-btn" onClick={fetchUserData} disabled={loading || !username || !cycle}
                style={{ ...V2Styles.btnPrimary, fontSize:15, padding:"12px 28px",
                  opacity:(!username||!cycle)?0.5:1,
                  cursor:(!username||!cycle)?"default":"pointer", flexShrink:0 }}>
                {loading ? "Loading…" : "Check My Entries"}
              </button>
            </div>
            {!cycle && (
              <div style={{ marginTop:12, fontSize:12, color:V2.midGray, textAlign:"center" }}>
                No active draw cycle found. Check back soon.
              </div>
            )}
          </div>

          {/* ── MY ENTRIES PANEL ──────────────────────────────────────────── */}
          {searched && !error && (
            <div className="gd-ticket gd-rise">
              <div className="gd-ticket-top">
                <div className="gd-total" style={{ minWidth:140 }}>
                  <div style={{ fontSize:12, fontWeight:800, letterSpacing:".16em", textTransform:"uppercase", opacity:.75, marginBottom:6 }}>
                    {username ? `@${username}` : "My Entries"}
                  </div>
                  {loading ? <Skel h={64} r={6} /> : (
                    <>
                      <div className="gd-ticket-total">{totals ? parseFloat(totals.total_active_entries).toFixed(2) : "0.00"}</div>
                      <div className="gd-ticket-lab">Total Entries in the Draw</div>
                    </>
                  )}
                </div>
                <div style={{ marginLeft:"auto", flexShrink:0 }} className="gd-ticket-art"><GdArt icon={ART.tickets} size={92} inline /></div>
              </div>
              <div className="gd-ticket-body">
                <span className="gd-notch" style={{ left:-11 }} /><span className="gd-notch" style={{ right:-11 }} />
              <div style={{ display:"flex", gap:16, flexWrap:"wrap", marginBottom:16, alignItems:"flex-start" }}>
                {/* Stat cards */}
                <div className="gd-stats-row" style={{ flex:1, minWidth:0 }}>
                  <StatCard icon={ART.proofs} label="From Proofs"
                    value={totals ? parseFloat(totals.proof_entries).toFixed(2) : "0.00"}
                    loading={loading} />
                  <StatCard icon={ART.tickets} label="Bonus Entries"
                    value={totals ? parseFloat(totals.active_bonus_entries).toFixed(2) : "0.00"}
                    sub={totals?.pending_bonus_entries > 0 ? `+${parseFloat(totals.pending_bonus_entries).toFixed(1)} pending` : null}
                    loading={loading} />
                  <StatCard icon={ART.streak} label="Streak Weight"
                    value={`${multiplier.toFixed(2)}×`}
                    sub={streak >= 14 ? `Day ${streak}` : "Reach Day 14"}
                    accent={multiplier > 1 ? V2.grassGreen : V2.midGray}
                    loading={loading} />
                  <StatCard icon={ART.token} label="Solana Wallet"
                    value={walletOk ? "Yes" : "No"}
                    sub={walletOk ? "Connected" : "Not connected"}
                    accent={walletOk ? V2.grassGreen : V2.midGray}
                    loading={loading} />
                </div>
              </div>

              {/* Eligibility / NFT strip */}
              {!loading && totals && (
                <div style={{ display:"flex", alignItems:"center", justifyContent:"center",
                  gap:20, padding:"12px", borderRadius:12,
                  background:"rgba(125,200,50,0.06)", border:`1px solid ${V2.borderSoft}`,
                  flexWrap:"wrap" }}>
                  {totals.eligible ? (
                    <div style={{ display:"flex", alignItems:"center", gap:6,
                      fontSize:13, fontWeight:700, color:V2.grassGreen }}>
                      NFT eligible
                    </div>
                  ) : (
                    <div style={{ fontSize:12, color:V2.midGray }}>
                      {totals.proof_day_count < 7
                        ? `${totals.proof_day_count}/7 proof days needed for eligibility`
                        : "Not yet eligible"}
                    </div>
                  )}
                  {walletOk && (
                    <div style={{ display:"flex", alignItems:"center", gap:6,
                      fontSize:13, fontWeight:600, color:V2.midGray }}>
                      Screen Touchers &amp; more
                    </div>
                  )}
                </div>
              )}

              {/* Disqualified warning */}
              {!loading && totals?.disqualified && (
                <div style={{ marginTop:12, padding:"12px 16px", borderRadius:12,
                  background:"rgba(230,80,80,0.08)", border:"1px solid rgba(230,80,80,0.3)",
                  fontSize:13, color:"#e05050" }}>
                  Your entries have been removed for this draw cycle.
                </div>
              )}

              {/* No entries state */}
              {!loading && searched && !totals && !error && (
                <div style={{ textAlign:"center", padding:"24px 0", color:V2.midGray }}>
                  <div style={{ marginBottom:8 }}><GdArt icon={ART.tickets} size={56} /></div>
                  <div style={{ fontSize:14, fontWeight:600, color:V2.forestGreen, marginBottom:4 }}>
                    No entries yet this cycle
                  </div>
                  <div style={{ fontSize:13 }}>Submit your first proof to start earning Grass Tickets!</div>
                  <Link href="/" style={{ ...V2Styles.btnPrimary, fontSize:13,
                    marginTop:16, display:"inline-flex", textDecoration:"none" }}>
                    Log Your Proof →
                  </Link>
                </div>
              )}
              </div>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div style={{ background:"white", borderRadius:16, padding:"24px",
              marginBottom:20, textAlign:"center",
              border:`1px solid rgba(230,80,80,0.3)` }}>
              <div style={{ fontSize:32, marginBottom:8 }}><Ico n="🔍" size={22} /></div>
              <div style={{ fontSize:14, fontWeight:700, color:"#e05050", marginBottom:4 }}>{error}</div>
              <div style={{ fontSize:12, color:V2.midGray }}>Check the spelling and try again.</div>
            </div>
          )}

          {/* ── MONTHLY REWARDS POOL ─────────────────────────────────────── */}
          <div style={{ marginBottom:24 }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:16 }}>
              <GdArt icon={ART.tickets} size={32} inline />
              <h2 style={{ fontFamily:V2.fontSans, fontSize:18, fontWeight:800, color:V2.forestGreen }}>
                Monthly Rewards Pool
              </h2>
            </div>

            <div className="gd-reward-grid">
              {rewardCards.map((r, i) => <RewardCard key={i} i={i} {...r} />)}
            </div>

            {/* Draw order info */}
            <div style={{ marginTop:14, padding:"12px 16px", borderRadius:12,
              background:"white", border:`1px solid ${V2.borderSoft}`,
              display:"flex", alignItems:"center", justifyContent:"space-between",
              flexWrap:"wrap", gap:10 }}>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                
                <span style={{ fontSize:12, color:V2.textMuted }}>
                  Draw order: Score Boosts → Shields → Packs → NFTs
                </span>
              </div>
              <span style={{ fontSize:12, color:V2.midGray }}>
                NFT eligibility requires a connected Solana wallet.
              </span>
            </div>
          </div>

          {/* ── HOW IT WORKS ──────────────────────────────────────────────── */}
          <div style={{ background:"white", borderRadius:20, padding:"28px 24px",
            boxShadow:"0 2px 16px rgba(26,74,10,0.07)", border:`1px solid ${V2.borderSoft}`,
            marginBottom:20 }}>
            {/* Entry Leaderboard */}
            <div style={{ background:"white", borderRadius:20,
              border:`1px solid ${V2.borderSoft}`,
              boxShadow:"0 2px 16px rgba(26,74,10,0.07)",
              overflow:"hidden", marginBottom:24 }}>
              <div style={{ padding:"20px 24px", borderBottom:`1px solid ${V2.borderSoft}`,
                display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <div>
                  <div style={{ fontSize:11, fontWeight:700, letterSpacing:"0.12em",
                    textTransform:"uppercase", color:V2.grassGreen, marginBottom:4 }}>
                    This Cycle
                  </div>
                  <div style={{ fontSize:18, fontWeight:800, color:V2.forestGreen }}>
                    <span style={{ display:"inline-flex", alignItems:"center", gap:8, whiteSpace:"nowrap" }}><GdArt icon={ART.winner} size={22} inline /> Entry Leaderboard</span>
                  </div>
                </div>
                <div style={{ fontSize:11, color:V2.midGray, marginLeft:8, textAlign:"right", fontSize:10 }}>Ranked by entries</div>
              </div>
              {lbLoading ? (
                <div style={{ padding:"24px" }}>
                  {[1,2,3,4,5].map(i=>(
                    <div key={i} style={{ display:"flex", gap:12, alignItems:"center",
                      padding:"10px 0", borderBottom:i<5?`1px solid ${V2.borderSoft}`:"none" }}>
                      <div style={{ width:28, height:16, borderRadius:4, background:"rgba(200,220,190,0.3)", animation:"v2Shimmer 1.4s infinite" }} />
                      <div style={{ flex:1, height:14, borderRadius:4, background:"rgba(200,220,190,0.3)", animation:"v2Shimmer 1.4s infinite" }} />
                      <div style={{ width:50, height:14, borderRadius:4, background:"rgba(200,220,190,0.3)", animation:"v2Shimmer 1.4s infinite" }} />
                    </div>
                  ))}
                </div>
              ) : lbData.length === 0 ? (
                <div style={{ padding:"40px 24px", textAlign:"center" }}>
                  <div style={{ marginBottom:8 }}><GdArt icon={ART.tickets} size={56} /></div>
                  <div style={{ fontSize:14, color:V2.midGray }}>No entries yet this cycle.</div>
                </div>
              ) : (
                <div>
                  {lbData.length >= 3 && (() => {
                    const spots = [[1, "linear-gradient(180deg,#a9b4a0,#7d8a74)", 74], [0, "linear-gradient(180deg,#e8b83a,#b88a14)", 100], [2, "linear-gradient(180deg,#c98a55,#9a6130)", 62]];
                    return (
                      <div className="gd-pod">
                        {spots.map(([idx, bg, h]) => {
                          const r = lbData[idx]; const isMe = username && r.username?.toLowerCase() === username.toLowerCase();
                          return (
                            <div key={idx} className="gd-pod-col">
                              <PodiumPfp url={avatars[String(r.username).toLowerCase()]} name={r.username} size={idx === 0 ? 76 : 60} ring={idx === 0 ? "#e8b83a" : idx === 1 ? "#a9b4a0" : "#c98a55"} />
                              <div className="gd-pod-name" style={{ color:isMe?V2.grassGreen:V2.forestGreen }}>@{r.username}</div>
                              <div className="gd-pod-block" style={{ background:bg, height:h }}>{parseFloat(r.total_active_entries||0).toFixed(1)}<small>#{idx+1} · entries</small></div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                  <div style={{ padding:"0 24px" }}>
                  {lbData.map((row, i) => {
                    if (lbData.length >= 3 && i < 3) return null;
                    const isMe = username && row.username?.toLowerCase() === username?.toLowerCase();
                    const medal = null;
                    const total = parseFloat(row.total_active_entries||0).toFixed(1);
                    const proof = parseFloat(row.proof_entries||0).toFixed(1);
                    const bonus = parseFloat(row.active_bonus_entries||0).toFixed(1);
                    return (
                      <div key={row.username} style={{
                        display:"flex", alignItems:"center", gap:12,
                        padding:"12px 0",
                        borderBottom:i<lbData.length-1?`1px solid ${V2.borderSoft}`:"none",
                        background:isMe?"rgba(125,200,50,0.04)":"transparent",
                      }}>
                        <div style={{ width:32, textAlign:"center", flexShrink:0 }}>
                          {medal
                            ? <Ico n={medal} size={24} />
                            : <span style={{ fontSize:13, fontWeight:700, color:V2.midGray }}>{i+1}</span>
                          }
                        </div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontSize:13, fontWeight:isMe?700:600,
                            color:isMe?V2.grassGreen:V2.forestGreen,
                            overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                            @{row.username}{isMe?" (you)":""}
                          </div>
                          <div style={{ fontSize:10, color:V2.midGray, marginTop:2 }}>
                            {proof} proof · {bonus} bonus
                          </div>
                        </div>
                        <div style={{ textAlign:"right", flexShrink:0 }}>
                          <div style={{ fontSize:14, fontWeight:700,
                            color:i===0?"#c8a84b":V2.forestGreen }}>
                            {total}
                          </div>
                          <div style={{ fontSize:9, color:V2.midGray, textTransform:"uppercase",
                            letterSpacing:"0.08em" }}>entries</div>
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
              {username && totals && !lbData.find(r=>r.username?.toLowerCase()===username?.toLowerCase()) && (
                <div style={{ padding:"12px 24px", borderTop:`1px solid ${V2.borderSoft}`,
                  background:"rgba(125,200,50,0.04)",
                  display:"flex", alignItems:"center", gap:12 }}>
                  <div style={{ fontSize:13, color:V2.midGray, flex:1 }}>Your position (not in top 20)</div>
                  <div style={{ fontSize:13, fontWeight:700, color:V2.grassGreen }}>
                    {parseFloat(totals.total_active_entries||0).toFixed(1)} entries
                  </div>
                </div>
              )}
            </div>

            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
              <GdArt icon={ART.streak} size={30} inline />
              <h2 style={{ fontFamily:V2.fontSans, fontSize:18, fontWeight:800, color:V2.forestGreen }}>
                How It Works
              </h2>
            </div>

            <HowItWorksStep num="1" icon={ART.proofs} title="Submit Daily Proofs"
              desc="Every approved outdoor proof earns Grass Draw entries. The more proofs you log, the more entries you earn." />

            <HowItWorksStep num="2" icon={ART.streak} title="Build Your Streak Weight"
              desc="Reach key streak milestones to increase your draw weight. Longer streaks = more impact per proof."
              aside={
                <div className="gd-how-aside" style={{ background:"rgba(125,200,50,0.06)",
                  borderRadius:12, padding:"14px", border:`1px solid ${V2.borderSoft}` }}>
                  <div style={{ fontSize:10, fontWeight:700, letterSpacing:"0.12em",
                    textTransform:"uppercase", color:V2.grassGreen, marginBottom:10,
                    textAlign:"center" }}>Streak Multipliers</div>
                  <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:6 }}>
                    {MULTIPLIERS.map(m => (
                      <div key={m.day} style={{ textAlign:"center", minWidth:0 }}>
                        <div style={{ fontSize:10, color:V2.midGray, marginBottom:3, whiteSpace:"nowrap" }}>Day {m.day}</div>
                        <div style={{ fontFamily:V2.fontSans, fontSize:15, fontWeight:800, whiteSpace:"nowrap",
                          color:V2.forestGreen }}>{m.mult.toFixed(2)}×</div>
                      </div>
                    ))}
                  </div>
                </div>
              } />

            <HowItWorksStep num="3" icon={ART.tickets} title="Earn Bonus Entries"
              desc="Win spotlights, post Flex Cards, log Field Guide entries, win challenges, and refer new members for bonus entries."
              aside={
                <div className="gd-how-aside" style={{ background:"rgba(125,200,50,0.06)",
                  borderRadius:12, padding:"14px", textAlign:"center",
                  border:`1px solid ${V2.borderGreen}` }}>
                  <div style={{ fontSize:13, color:V2.forestGreen, lineHeight:1.5 }}>
                    Bonus entries are capped at{" "}
                    <span style={{ fontWeight:800, color:V2.grassGreen }}>50%</span>{" "}
                    of your proof entries.
                  </div>
                </div>
              } />

            <HowItWorksStep num="4" icon={ART.winner} title="Monthly Draw"
              desc="At the end of each cycle, winners are drawn by weighted random selection. The more entries you have, the stronger your position."
              aside={
                <div className="gd-how-aside" style={{ background:"rgba(232,160,32,0.06)",
                  borderRadius:12, padding:"14px", textAlign:"center",
                  border:`1px solid ${V2.borderGold}` }}>
                  <div style={{ marginBottom:6 }}><GdArt icon={ART.winner} size={52} /></div>
                  <div style={{ fontSize:13, color:V2.gold, fontWeight:600, lineHeight:1.5 }}>
                    Winners announced shortly after the cycle ends.
                  </div>
                </div>
              } />
          </div>

          {/* ── GOOD TO KNOW ──────────────────────────────────────────────── */}
          <div style={{ background:"white", borderRadius:20, padding:"24px",
            boxShadow:"0 2px 16px rgba(26,74,10,0.07)", border:`1px solid ${V2.borderSoft}` }}>
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:16 }}>
              
              <h3 style={{ fontFamily:V2.fontSans, fontSize:16, fontWeight:800,
                color:V2.grassGreen }}>Good to Know</h3>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12 }}>
              {[
                "Draw order: Score Boosts → Shields → Packs → NFTs.",
                "NFT eligibility requires a connected Solana wallet.",
                "Bonus entries are capped at 50% of proof entries.",
                "Every valid approved proof counts toward entries.",
                "Entry totals reset at the start of each draw cycle.",
                "You need 7 proof days in the cycle to be eligible.",
              ].map((tip, i) => (
                <div key={i} style={{ display:"flex", alignItems:"flex-start", gap:10,
                  fontSize:12, color:V2.textBody, lineHeight:1.5 }}>
                  <span style={{ color:V2.grassGreen, fontWeight:700, flexShrink:0 }}>✓</span>
                  {tip}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}