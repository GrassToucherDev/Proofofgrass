// POST { username } -> claim the free mint spot. Needs: one finished path, a verified wallet and a connected X account.
import { requireOwner, adminClient } from "../../../utils/requireOwner";
import { evaluate } from "../../../utils/roadToWago";
import { getPausedSet } from "../../../utils/pauses";

const MSG = { closed: "The claim window is closed.", full: "All free mint spots have been claimed.", already: "You already claimed your spot.", wallet_taken: "That wallet already holds a spot." };

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const who = await requireOwner(req, res, req.body?.username);
  if (!who) return;
  const db = adminClient();
  try {
    const paused = await getPausedSet(db, [who.username]);
    if (paused.has(who.username)) return res.status(403).json({ error: "This account is paused." });
    const st = await evaluate(db, who.username);
    if (st.claim) return res.status(200).json({ ok: true, already: true });
    if (!st.finished.length) return res.status(400).json({ error: "Finish a path first." });
    if (!st.requirements.wallet) return res.status(400).json({ error: "Verify your Solana wallet on your profile first.", code: "wallet" });
    if (!st.requirements.x) return res.status(400).json({ error: "Connect your X account first.", code: "x" });
    const [{ data: prof }, { data: xl }] = await Promise.all([
      db.from("Profiles").select("wallet_address").ilike("username", who.username).maybeSingle(),
      db.from("x_links").select("x_username").eq("username", who.username).maybeSingle(),
    ]);
    const { data: r, error } = await db.rpc("road_claim", { p_username: who.username, p_path: st.finished[0], p_wallet: prof.wallet_address, p_x: xl?.x_username || null });
    if (error) throw error;
    if (r !== "ok") return res.status(409).json({ error: MSG[r] || "Could not claim.", code: r });
    return res.status(200).json({ ok: true });
  } catch (e) { console.error("[road/claim]", e); return res.status(500).json({ error: "Could not claim." }); }
}
