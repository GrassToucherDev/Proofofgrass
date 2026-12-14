// GET ?username= (signed-in owner) -> everything the Road to WAGO page shows.
import { requireOwner, adminClient } from "../../../utils/requireOwner";
import { evaluate, PATHS, roadCounts } from "../../../utils/roadToWago";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const who = await requireOwner(req, res, req.query.username);
  if (!who) return;
  try {
    const db = adminClient();
    const state = await evaluate(db, who.username);
    const { count } = await db.from("road_claims").select("username", { count: "exact", head: true });
    let counts = { on_road: null, finished_people: null };
    try { counts = await roadCounts(db); } catch (e) { /* totals are optional */ }
    return res.status(200).json({ ...state, claimed_total: count ?? 0, ...counts, paths_meta: PATHS });
  } catch (e) { console.error("[road/state]", e); return res.status(500).json({ error: "Could not load." }); }
}
