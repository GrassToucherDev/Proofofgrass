// Event banner for /road-to-wago. Shows only while the event is open, so it never advertises something people can't join.
import { useState, useEffect } from "react";
import Link from "next/link";
import { daysLeft, daysLeftLabel } from "../utils/roadTiming";

export default function RoadHeroBanner({ maxWidth = 1100 }) {
  const [s, setS] = useState(null);
  useEffect(() => {
    let a = true;
    fetch("/api/road/status").then(r => r.ok ? r.json() : null).then(d => { if (a && d?.open) setS(d); }).catch(() => {});
    return () => { a = false; };
  }, []);
  if (!s) return null;
  return (
    <div style={{ maxWidth, margin: "0 auto", padding: "14px 16px 0" }}>
      <Link href="/road-to-wago" aria-label="Road to WAGO. Finish a path and earn a free WAGO Origins mint spot."
        style={{ position: "relative", display: "block", borderRadius: 18, overflow: "hidden", border: "2px solid #e8b83a", boxShadow: "0 6px 24px rgba(26,74,10,0.18)", lineHeight: 0, background: "#fbf4de", containerType: "inline-size", textDecoration: "none" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/road/banner.jpg" alt="" width={1600} height={900} style={{ width: "100%", display: "block", height: "clamp(160px, 26vw, 280px)", objectFit: "cover", objectPosition: "60% 40%" }} />
        <div style={{ position: "absolute", left: "4%", top: "50%", transform: "translateY(-50%)", width: "40%", lineHeight: 1.15 }}>
          <div style={{ fontWeight: 800, color: "#1a4a0a", fontSize: "clamp(18px,6.2cqw,40px)", lineHeight: 1.05 }}>Road to WAGO</div>
          <div style={{ color: "#1f2d17", fontSize: "clamp(11px,2.4cqw,16px)", fontWeight: 600, margin: "4px 0 8px" }}>Finish a path. Earn a free mint spot.</div>
          <span style={{ display: "inline-block", background: "#e8b83a", color: "#1f2d17", fontWeight: 800, borderRadius: 8, padding: "5px 12px", fontSize: "clamp(10px,2.3cqw,14px)" }}>
            {typeof s.left === "number" ? `${s.left} spots left` : "Start now"}
          </span>
          {daysLeft(s.ends_at) != null && <span style={{ display: "inline-block", marginLeft: 6, background: "#1a4a0a", color: "#fff", fontWeight: 800, borderRadius: 8, padding: "5px 10px", fontSize: "clamp(10px,2.3cqw,14px)" }}>{daysLeftLabel(daysLeft(s.ends_at))}</span>}
        </div>
      </Link>
    </div>
  );
}
