// Road to WAGO, browser side: where a player is on the road, the share card, and the share caption.
import { loadImageSafe } from "./spotlightImage";

// Rounded rectangle path (the shared helper's left edge is skewed, so this card draws its own).
const rr = (c, x, y, w, h, r) => {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
};

export const ORDER = ["streak", "wear", "community", "explorer"];
const LABELS = { streak: "Streak", wear: "Wear the WAGO", community: "Community", explorer: "Explorer" };
const ICONS = { streak: "/road/streak.png", wear: "/road/wear.png", community: "/road/community.png", explorer: "/road/explorer.png" };
const INK = "#2b1700", FRED = "Fredoka,'Nunito',system-ui,sans-serif", NUN = "Nunito,system-ui,sans-serif";

// Where the player is on the whole road: Start > Finish a path > Claim the spot > Every path.
export function roadPosition(st) {
  if (!st || !st.joined) return 0;
  const done = st.finished?.length || 0;
  if (st.claim) return 66 + Math.max(0, done - 1) * (34 / 3);
  if (done > 0) return 33;
  const best = Math.max(0, ...ORDER.map((k) => { const p = st.paths?.[k]; return p ? Math.min(1, p.have / p.need) : 0; }));
  return Math.max(3, Math.round(best * 31));
}

export function roadCaption(st, username) {
  const done = st?.finished?.length || 0;
  const left = typeof st?.spotsLeft === "number" ? ` Only ${st.spotsLeft} free spots left.` : "";
  const link = "proofofgrass.app/road-to-wago";
  if (done >= 4) return `Every path finished on the Road to WAGO. Golden WAGO unlocked.\n\nFree WAGO Origins mint spot claimed.${left}\n\n${link}`;
  if (st?.claim) return `Free WAGO Origins mint spot locked in. I finished the ${LABELS[st.claim.path] || "Road"} path on the Road to WAGO, and ${4 - done} to go for the Golden WAGO.${left}\n\n${link}`;
  if (done > 0) return `Path finished on the Road to WAGO. My free WAGO Origins mint spot is on its way.${left}\n\nPick your path:\n${link}`;
  const best = ORDER.map((k) => ({ k, p: st?.paths?.[k] })).filter((x) => x.p).sort((a, b) => b.p.have / b.p.need - a.p.have / a.p.need)[0];
  if (st?.joined && best && best.p.have > 0) return `On the Road to WAGO. ${LABELS[best.k]}: ${best.p.have} of ${best.p.need}. Finish a path, earn a free WAGO Origins mint spot.${left}\n\n${link}`;
  return `I just started the Road to WAGO. Finish a path, earn a free WAGO Origins mint spot.${left}\n\n${link}`;
}

export async function renderRoadCard(st, username) {
  try { await Promise.all([document.fonts.load(`800 80px Fredoka`), document.fonts.load(`800 40px Nunito`)]); } catch {}
  const W = 1080, H = 1350, ld = (s) => loadImageSafe(s).catch(() => null);
  const [banner, wago, prize, ...icons] = await Promise.all([ld("/road/banner.jpg"), ld("/road/wear.png"), ld("/road/golden-wago.png"), ...ORDER.map((k) => ld(ICONS[k]))]);
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#ff8a1f"); bg.addColorStop(0.6, "#ff9a35"); bg.addColorStop(1, "#ffb25c");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 0, 20, W / 2, 0, 700); glow.addColorStop(0, "rgba(255,214,120,.9)"); glow.addColorStop(1, "rgba(255,214,120,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, 700);

  // banner
  const bx = 60, by = 56, bw = 960, bh = 440;
  g.save(); rr(g, bx, by, bw, bh, 36); g.clip();
  if (banner) { const s = Math.max(bw / banner.width, bh / banner.height); const dw = banner.width * s, dh = banner.height * s; g.drawImage(banner, bx + (bw - dw) * 0.6, by + (bh - dh) * 0.45, dw, dh); }
  g.restore(); g.lineWidth = 8; g.strokeStyle = INK; rr(g, bx, by, bw, bh, 36); g.stroke();

  g.textAlign = "center"; g.fillStyle = INK; g.textBaseline = "alphabetic";
  g.font = `800 92px ${FRED}`; g.fillText("ROAD TO WAGO", W / 2, 612);
  g.font = `800 44px ${NUN}`; g.fillText(`@${username}`, W / 2, 668);

  // progress bar + prize
  const pos = roadPosition(st), all = (st?.finished?.length || 0) >= 4;
  const tx = 100, ty = 770, tw = 760, th = 44;
  g.fillStyle = "#fff3dc"; rr(g, tx, ty, tw, th, 22); g.fill();
  if (pos > 0) { g.save(); rr(g, tx, ty, tw, th, 22); g.clip(); g.fillStyle = pos > 66 ? "#f0b400" : "#3f8f1c"; g.fillRect(tx, ty, tw * pos / 100, th); g.restore(); }
  g.lineWidth = 6; g.strokeStyle = INK; rr(g, tx, ty, tw, th, 22); g.stroke();
  [0, 33, 66].forEach((a) => { const x = tx + tw * a / 100; g.beginPath(); g.arc(x, ty + th / 2, 15, 0, 7); g.fillStyle = pos >= a ? "#e8b83a" : "#fff"; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); });
  if (prize) {
    const ps = 190, px = tx + tw - 20, py = ty + th / 2 - ps / 2;
    if (all) { g.save(); g.shadowColor = "rgba(255,230,110,1)"; g.shadowBlur = 40; g.drawImage(prize, px, py, ps, ps); g.restore(); }
    else { const o = document.createElement("canvas"); o.width = o.height = ps; const og = o.getContext("2d"); og.drawImage(prize, 0, 0, ps, ps); og.globalCompositeOperation = "source-atop"; og.fillStyle = "rgba(35,22,10,.82)"; og.fillRect(0, 0, ps, ps); g.drawImage(o, px, py, ps, ps); }
  }
  if (wago && !all) g.drawImage(wago, tx + tw * pos / 100 - 48, ty + th / 2 - 48, 96, 96);

  // four paths
  const cw = 232, gap = 20, sx = (W - (cw * 4 + gap * 3)) / 2, cy = 960, ch = 270;
  ORDER.forEach((k, i) => {
    const p = st?.paths?.[k] || { have: 0, need: 1, done: false }, x = sx + i * (cw + gap);
    g.fillStyle = "#fff"; rr(g, x, cy, cw, ch, 28); g.fill(); g.lineWidth = 6; g.strokeStyle = p.done ? "#e8b83a" : INK; rr(g, x, cy, cw, ch, 28); g.stroke();
    if (icons[i]) g.drawImage(icons[i], x + cw / 2 - 70, cy + 18, 140, 140);
    g.fillStyle = INK; g.font = `800 25px ${FRED}`; g.fillText(k === "wear" ? "Wear WAGO" : LABELS[k], x + cw / 2, cy + 196);
    g.font = `800 30px ${NUN}`; g.fillStyle = p.done ? "#a47a00" : "#4a3a28"; g.fillText(p.done ? "DONE" : `${p.have}/${p.need}`, x + cw / 2, cy + 240);
  });
  g.fillStyle = INK; g.font = `800 36px ${NUN}`; g.fillText("proofofgrass.app/road-to-wago", W / 2, 1300);
  return c.toDataURL("image/png");
}
