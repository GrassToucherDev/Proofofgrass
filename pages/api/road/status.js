// GET -> is Road to WAGO open, and how many free spots are left (public, no user data).
import { adminClient } from "../../../utils/requireOwner";
import { getSettings, isOpen } from "../../../utils/roadToWago";
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const db = adminClient();
  const s = await getSettings(db);
  const open = isOpen(s);
  let left = null;
  if (open) { const { count } = await db.from("road_claims").select("username", { count: "exact", head: true }); left = Math.max(0, s.mint_cap - (count ?? 0)); }
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
  return res.status(200).json({ open, left, ends_at: open ? s.ends_at : null });
}
