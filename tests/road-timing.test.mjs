import { describe, it, expect } from "vitest";
import { daysLeft, daysLeftLabel, startBy } from "../utils/roadTiming";

const DAY = 86400000;
const now = Date.parse("2026-12-14T12:00:00Z");

describe("roadTiming", () => {
  it("counts whole days left, rounded up", () => {
    expect(daysLeft(new Date(now + 48 * DAY).toISOString(), now)).toBe(48);
    expect(daysLeft(new Date(now + 2.2 * DAY).toISOString(), now)).toBe(3);
  });
  it("returns null with no close date, a bad one, or one in the past", () => {
    expect(daysLeft(null, now)).toBeNull();
    expect(daysLeft("nope", now)).toBeNull();
    expect(daysLeft(new Date(now - DAY).toISOString(), now)).toBeNull();
  });
  it("labels the last day", () => {
    expect(daysLeftLabel(1)).toBe("Last day");
    expect(daysLeftLabel(48)).toBe("48 days left");
    expect(daysLeftLabel(null)).toBe("");
  });
  it("works out the last day to start a 30 day path", () => {
    const end = new Date(now + 48 * DAY).toISOString();
    const r = startBy(end, 30, now);
    expect(r.at).toBe(now + 18 * DAY);
    expect(r.passed).toBe(false);
    expect(startBy(end, 30, now + 19 * DAY).passed).toBe(true);
    expect(startBy(null, 30, now)).toBeNull();
  });
});
