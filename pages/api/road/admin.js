// Admin (x-admin-secret). GET -> settings, pool, counts. GET ?export=1 -> CSV of claims.
// POST { action: settings|pool_add|pool_toggle|pool_remove, ... }
import { isAdminRequest } from "../../../utils/adminApi";
import { adminClient } from "../../../utils/requireOwner";
import { dHash } from "../../../utils/roadToWago";

const csv = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!isAdminRequest(req)) return res.status(401).json({ error: "Unauthorized" });
  const db = adminClient();
  try {
    if (req.method === "GET") {
      if (req.query.export) {
        const { data } = await db.from("road_claims").select("*").order("claimed_at");
        const rows = [["username", "wallet", "x_username", "path", "claimed_at"], ...(data || []).map((r) => [r.username, r.wallet, r.x_username, r.path, r.claimed_at])];
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", "attachment; filename=road-to-wago-claims.csv");
        if (!req.query.keep) await db.from("road_claims").update({ exported_at: new Date().toISOString() }).is("exported_at", null);
        return res.status(200).send(rows.map((r) => r.map(csv).join(",")).join("\n"));
      }
      const [{ data: settings }, { data: pool }, { count: joins }, { count: claims }, { count: bonuses }] = await Promise.all([
        db.from("road_settings").select("*").eq("id", 1).maybeSingle(),
        db.from("road_promo_pool").select("id,label,image_url,active").order("id"),
        db.from("road_joins").select("username", { count: "exact", head: true }),
        db.from("road_claims").select("username", { count: "exact", head: true }),
        db.from("road_bonuses").select("username", { count: "exact", head: true }),
      ]);
      return res.status(200).json({ settings, pool, joins, claims, bonuses });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    const b = req.body || {};
    if (b.action === "settings") {
      const patch = {};
      if (typeof b.enabled === "boolean") patch.enabled = b.enabled;
      for (const k of ["starts_at", "ends_at"]) {
        if (!b[k]) continue;
        const d = new Date(b[k]);
        if (isNaN(d.getTime())) return res.status(400).json({ error: `${k === "starts_at" ? "Start" : "End"} date is not valid.` });
        patch[k] = d.toISOString();
      }
      if (patch.starts_at && patch.ends_at && patch.ends_at <= patch.starts_at) return res.status(400).json({ error: "The end date must be after the start date." });
      if (!Object.keys(patch).length) return res.status(400).json({ error: "Nothing to save." });
      if (Number.isFinite(+b.mint_cap) && +b.mint_cap > 0) patch.mint_cap = Math.floor(+b.mint_cap);
      if (Number.isFinite(+b.bonus_points) && +b.bonus_points >= 0) patch.bonus_points = Math.floor(+b.bonus_points);
      const { data: saved, error } = await db.from("road_settings").update(patch).eq("id", 1).select("id");
      if (error) return res.status(500).json({ error: `Database said: ${error.message}` });
      if (!saved?.length) return res.status(500).json({ error: "Settings row is missing. Run: insert into road_settings (id) values (1) on conflict do nothing;" });
      return res.status(200).json({ ok: true });
    }
    if (b.action === "pool_add") {
      // image_data: a data URL of the promo PFP. We keep a fingerprint, plus the image for display.
      const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(b.image_data || ""));
      if (!m || m[2].length > 4_000_000) return res.status(400).json({ error: "Send a PNG, JPG or WebP under 3MB." });
      const phash = await dHash(Buffer.from(m[2], "base64"));
      const { error } = await db.from("road_promo_pool").insert([{ label: String(b.label || "").slice(0, 60), image_url: b.image_data, phash, active: true }]);
      if (error) throw error;
      return res.status(200).json({ ok: true, phash });
    }
    if (b.action === "pool_toggle") { await db.from("road_promo_pool").update({ active: !!b.active }).eq("id", b.id); return res.status(200).json({ ok: true }); }
    if (b.action === "pool_remove") { await db.from("road_promo_pool").delete().eq("id", b.id); return res.status(200).json({ ok: true }); }
    return res.status(400).json({ error: "Unknown action." });
  } catch (e) { console.error("[road/admin]", e); return res.status(500).json({ error: `Failed: ${e?.message || "unknown error"}` }); }
}
