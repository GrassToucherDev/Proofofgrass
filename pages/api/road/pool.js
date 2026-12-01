// GET -> the promo WAGOs people may wear (public; fingerprints are not exposed).
import { adminClient } from "../../../utils/requireOwner";
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const { data } = await adminClient().from("road_promo_pool").select("id,label,image_url").eq("active", true).order("id");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).json({ pool: data || [] });
}
