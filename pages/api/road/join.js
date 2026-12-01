// POST { username, path? } -> start the road, or switch to another path until one is finished.
import { requireOwner, adminClient } from "../../../utils/requireOwner";
import { getSettings, isOpen, PATH_KEYS } from "../../../utils/roadToWago";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const who = await requireOwner(req, res, req.body?.username);
  if (!who) return;
  const db = adminClient();
  const s = await getSettings(db);
  if (!isOpen(s)) return res.status(403).json({ error: "Road to WAGO is not open right now." });
  const path = req.body?.path;
  if (path != null && !PATH_KEYS.includes(path)) return res.status(400).json({ error: "Unknown path." });
  const { data: cur } = await db.from("road_joins").select("username").eq("username", who.username).maybeSingle();
  if (!cur) {
    const { error } = await db.from("road_joins").insert([{ username: who.username, path: path || null }]);
    if (error) return res.status(500).json({ error: "Could not join." });
  } else if (path) {
    const { error } = await db.from("road_joins").update({ path }).eq("username", who.username);
    if (error) return res.status(500).json({ error: "Could not save." });
  }
  if (path === "wear") await db.from("road_wear").upsert({ username: who.username }, { onConflict: "username", ignoreDuplicates: true });
  return res.status(200).json({ ok: true });
}
