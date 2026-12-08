// "Connect X" row for a secured username. Read-only link: we only learn which X account they own.
import { useEffect, useState } from "react";
import { V2, V2Styles } from "../utils/v2Theme";

const MESSAGES = {
  ok: ["good", "X account connected."],
  ok_bonus: ["good", "X account connected. +100 Grass Score added."],
  denied: ["warn", "You cancelled the X connection. Nothing was saved."],
  expired: ["warn", "That X connection timed out. Please try again."],
  signin: ["warn", "Sign in with Google again, then reconnect X."],
  not_owner: ["warn", "Only the Google account that secured this username can connect X."],
  x_taken: ["bad", "That X account is already connected to another Proof of Grass username."],
  x_failed: ["bad", "X didn't answer. Please try again in a moment."],
  failed: ["bad", "Could not save the connection. Please try again."],
  slow_down: ["warn", "Too many attempts. Please wait a few minutes."],
  unavailable: ["warn", "Connecting X isn't available yet."],
};

export default function ConnectX({ username, secured = false }) {
  const [st, setSt] = useState(null);
  const [note, setNote] = useState(() => {
    try { const c = typeof window === "undefined" ? null : new URL(window.location.href).searchParams.get("x_link"); return c && MESSAGES[c] ? MESSAGES[c] : null; } catch { return null; }
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off = false;
    fetch(`/api/x/status?username=${encodeURIComponent(username)}`, { cache: "no-store" }).then(r => r.json()).then(d => { if (!off) setSt(d); }).catch(() => {});
    try { // tidy the address bar once the result has been read
      const u = new URL(window.location.href);
      if (u.searchParams.has("x_link")) { u.searchParams.delete("x_link"); window.history.replaceState({}, "", u.pathname + (u.search || "") + u.hash); }
    } catch {}
    return () => { off = true; };
  }, [username]);

  const Secured = secured ? (
    <div className="cx-line">
      <span className="cx-chip cx-ok">✓ <strong>@{username}</strong> secured</span>
    </div>
  ) : null;

  if (!st || !st.enabled || !st.mine) return (
    <>
      {secured && <style>{LINE_CSS}</style>}
      {Secured}
      {note ? <Note n={note} /> : null}
    </>
  );

  const unlink = async () => {
    if (!window.confirm("Disconnect your X account from this username?")) return;
    setBusy(true);
    try { await fetch("/api/x/unlink", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username }) }); const d = await fetch(`/api/x/status?username=${encodeURIComponent(username)}`, { cache: "no-store" }).then(r => r.json()); setSt(d); } catch {}
    setBusy(false);
  };

  if (!st.linked) {
    return (
      <>
        <style>{PROMO_CSS}</style>
        {secured && <style>{LINE_CSS}</style>}
        {Secured}
        <div className="cx-promo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="cx-wago" src="/mascot/wago-celebrate.webp" alt="" width="84" height="84" />
          <div className="cx-body">
            <div className="cx-badge">{st.bonus ? `+${st.bonus} Grass Score` : "Connect X"}<span> one time</span></div>
            <div className="cx-title">Connect your X account</div>
            <div className="cx-text">So we can credit and tag the right person when you hit a milestone. It is read-only: we only see which account is yours and can never post or follow for you.</div>
            <a className="cx-btn" href={`/api/x/start?username=${encodeURIComponent(username)}`}>{st.bonus ? `Connect X and get +${st.bonus}` : "Connect X"}</a>
          </div>
        </div>
        {note && <Note n={note} />}
      </>
    );
  }

  return (
    <>
      <style>{LINE_CSS}</style>
      <div className="cx-line">
        {secured && <span className="cx-chip cx-ok">✓ <strong>@{username}</strong> secured</span>}
        <span className="cx-chip">X <strong>@{st.handle}</strong></span>
        <span className="cx-links">
          <a href={`/api/x/start?username=${encodeURIComponent(username)}`}>Reconnect</a>
          <span aria-hidden="true">·</span>
          <button onClick={unlink} disabled={busy}>Disconnect</button>
        </span>
      </div>
      {note && <Note n={note} />}
    </>
  );
}

const LINE_CSS = `
.cx-line{display:flex;flex-wrap:wrap;align-items:center;gap:8px 8px;margin:0 0 12px;font-size:13px}
.cx-chip{display:inline-flex;align-items:center;gap:5px;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,.85);border:1px solid rgba(20,57,31,.12);color:#2c4a35;font-weight:600;line-height:1.2;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cx-chip strong{font-weight:800;color:#14391f}
.cx-ok{background:#e4f4e8;border-color:rgba(47,125,18,.25)}
.cx-links{margin-left:auto;display:inline-flex;gap:6px;align-items:center;color:#6b7f70;font-size:12px}
.cx-links a,.cx-links button{background:none;border:none;padding:2px 0;cursor:pointer;font:inherit;color:#6b7f70;text-decoration:none}
.cx-links a:hover,.cx-links button:hover{color:#2f7d12;text-decoration:underline}
`;

const PROMO_CSS = `
.cx-promo{display:flex;gap:16px;align-items:center;margin:0 0 16px;padding:18px 20px;border-radius:20px;border:2px solid #f2c53d;
  background:linear-gradient(135deg,#fff3c4 0%,#ffe9a0 45%,#d9f2b3 100%);box-shadow:0 8px 24px rgba(240,160,32,.22);position:relative;overflow:hidden}
.cx-promo:before{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-18deg);animation:cxShine 5s ease-in-out infinite}
.cx-wago{flex:0 0 auto;width:84px;height:84px;object-fit:contain;animation:cxBob 2.6s ease-in-out infinite;filter:drop-shadow(0 4px 6px rgba(60,40,0,.25))}
.cx-body{min-width:0;flex:1}
.cx-badge{display:inline-block;background:#f07020;color:#fff;font-weight:800;font-size:15px;letter-spacing:.2px;padding:5px 12px;border-radius:999px;box-shadow:0 3px 0 #c4561a}
.cx-badge span{font-weight:600;font-size:12px;opacity:.9;margin-left:6px}
.cx-title{font-size:21px;font-weight:800;color:#2a2108;margin:9px 0 3px;line-height:1.2}
.cx-text{font-size:14px;color:#4a3d12;line-height:1.45;margin-bottom:12px;max-width:560px}
.cx-btn{display:inline-block;background:#2f7d12;color:#fff!important;font-weight:800;font-size:16px;padding:12px 22px;border-radius:999px;text-decoration:none;box-shadow:0 4px 0 #1f5a0b;animation:cxPulse 2.4s ease-in-out infinite}
.cx-btn:active{transform:translateY(2px);box-shadow:0 2px 0 #1f5a0b}
@keyframes cxBob{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-6px) rotate(2deg)}}
@keyframes cxShine{0%,60%{left:-60%}100%{left:130%}}
@keyframes cxPulse{0%,100%{box-shadow:0 4px 0 #1f5a0b,0 0 0 0 rgba(47,125,18,.45)}50%{box-shadow:0 4px 0 #1f5a0b,0 0 0 9px rgba(47,125,18,0)}}
@media (max-width:520px){.cx-promo{flex-direction:column;text-align:center;padding:16px}.cx-wago{width:96px;height:96px}.cx-btn{display:block;width:100%;box-sizing:border-box}.cx-text{margin-left:auto;margin-right:auto}}
@media (prefers-reduced-motion:reduce){.cx-wago,.cx-btn,.cx-promo:before{animation:none}}
`;

function Note({ n }) {
  const color = n[0] === "good" ? "#1f6b2f" : n[0] === "bad" ? "#b3261e" : "#7a5b00";
  return <div role="status" style={{ marginTop: 8, fontSize: 13, color }}>{n[1]}</div>;
}
