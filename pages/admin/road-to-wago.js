// /admin/road-to-wago: switch the event on, set window and cap, manage the promo pool, export claims.
import { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { V2 } from "../../utils/v2Theme";

const box = { color: "#1f2d17", background: "#fff", border: `1px solid ${V2.borderSoft}`, borderRadius: 14, padding: 16, marginBottom: 14 };
const inp = { boxSizing: "border-box", border: `1px solid ${V2.borderSoft}`, borderRadius: 8, padding: "8px 10px", fontSize: 16, background: "#fff", color: "#1f2d17", width: "100%", fontFamily: "inherit" };
const btn = { border: `1px solid ${V2.borderSoft}`, background: "#fff", borderRadius: 8, padding: "9px 14px", fontSize: 13.5, cursor: "pointer", color: V2.forestGreen, fontWeight: 700 };
const local = (iso) => { try { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); } catch { return ""; } };

export default function AdminRoad() {
  const [secret, setSecret] = useState("");
  const [d, setD] = useState(null);
  const [f, setF] = useState({});
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const H = { "x-admin-secret": secret, "Content-Type": "application/json" };

  const load = async () => {
    setNote("");
    const r = await fetch("/api/road/admin", { headers: H }); const j = await r.json().catch(() => ({}));
    if (!r.ok) return setNote(j.error || `Failed (${r.status})`);
    setD(j); const s = j.settings || {};
    setF({ enabled: !!s.enabled, starts_at: local(s.starts_at), ends_at: local(s.ends_at), mint_cap: s.mint_cap, bonus_points: s.bonus_points });
  };
  const post = async (body) => {
    const r = await fetch("/api/road/admin", { method: "POST", headers: H, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({}));
    setNote(r.ok ? "Saved." : j.error || "Failed."); if (r.ok) load();
  };
  const addImg = (file) => {
    if (!file) return; const fr = new FileReader();
    fr.onload = () => post({ action: "pool_add", label, image_data: fr.result }); fr.readAsDataURL(file); setLabel("");
  };
  const exportCsv = async () => {
    const r = await fetch("/api/road/admin?export=1", { headers: H }); if (!r.ok) return setNote("Export failed.");
    const url = URL.createObjectURL(await r.blob()); const a = document.createElement("a"); a.href = url; a.download = "road-to-wago-claims.csv"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); load();
  };

  return (
    <div style={{ padding: "24px 16px", background: "#fafaf5", color: "#1f2d17", minHeight: "100vh", fontFamily: V2.fontSans }}>
      <Head><title>Road to WAGO admin</title><meta name="robots" content="noindex" /></Head>
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        <Link href="/admin/wheel" style={{ fontSize: 13, color: V2.grassDark, textDecoration: "none" }}>&larr; Admin</Link>
        <h1 style={{ fontSize: 26, margin: "8px 0 12px", color: V2.forestGreen }}>Road to WAGO</h1>
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <input type="password" placeholder="Admin secret" value={secret} onChange={(e) => setSecret(e.target.value)} style={inp} />
          <button onClick={load} style={btn}>Load</button>
        </div>
        {note && <div style={{ ...box, fontSize: 13.5, background: "#fffbe6" }}>{note}</div>}
        {d && (
          <>
            <div style={box}>
              <b>Event</b>
              <p style={{ fontSize: 13, margin: "6px 0" }}>{d.joins} joined | {d.claims} claimed | {d.bonuses} finished every path</p>
              <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "8px 0" }}><input type="checkbox" checked={!!f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} /> Open to players</label>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 8 }}>
                <label style={{ fontSize: 12.5 }}>Starts<input type="datetime-local" style={inp} value={f.starts_at || ""} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></label>
                <label style={{ fontSize: 12.5 }}>Ends<input type="datetime-local" style={inp} value={f.ends_at || ""} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></label>
                <label style={{ fontSize: 12.5 }}>Free spots<input type="number" style={inp} value={f.mint_cap ?? ""} onChange={(e) => setF({ ...f, mint_cap: e.target.value })} /></label>
                <label style={{ fontSize: 12.5 }}>All paths bonus (Grass Score)<input type="number" style={inp} value={f.bonus_points ?? ""} onChange={(e) => setF({ ...f, bonus_points: e.target.value })} /></label>
              </div>
              <button style={{ ...btn, marginTop: 10 }} onClick={() => post({ action: "settings", ...f })}>Save settings</button>
            </div>
            <div style={box}>
              <b>Promo WAGO pool</b>
              <p style={{ fontSize: 12.5, margin: "6px 0" }}>Upload the exact images people may wear. Any one of them counts. The daily check matches by fingerprint, so X recompressing the picture is fine.</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, margin: "10px 0" }}>
                {d.pool.map((p) => (
                  <div key={p.id} style={{ width: 96, textAlign: "center", opacity: p.active ? 1 : 0.4 }}>
                    <img src={p.image_url} alt="" style={{ width: 96, height: 96, borderRadius: 10, objectFit: "cover" }} />
                    <div style={{ fontSize: 11 }}>{p.label}</div>
                    <button style={{ ...btn, padding: "3px 6px", fontSize: 11 }} onClick={() => post({ action: "pool_toggle", id: p.id, active: !p.active })}>{p.active ? "Off" : "On"}</button>
                    <button style={{ ...btn, padding: "3px 6px", fontSize: 11, marginLeft: 3 }} onClick={() => post({ action: "pool_remove", id: p.id })}>X</button>
                  </div>
                ))}
              </div>
              <input placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} style={{ ...inp, marginBottom: 8 }} />
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => addImg(e.target.files?.[0])} />
            </div>
            <div style={box}>
              <b>Claims</b>
              <p style={{ fontSize: 12.5, margin: "6px 0" }}>CSV of username, wallet, X handle, path. Use it as the free mint allowlist.</p>
              <button style={btn} onClick={exportCsv}>Download claims CSV</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
