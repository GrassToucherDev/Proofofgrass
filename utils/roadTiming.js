// Road to WAGO timing helpers. Pure, no server imports, so the page and the banner can use them.
// Everything is read from the close date set in the admin page (ends_at); nothing is hard coded.
const DAY = 86400000;

// Whole days left until the Road closes (rounded up). null when there is no usable close date or it has passed.
export function daysLeft(endsAt, now = Date.now()) {
  if (!endsAt) return null;
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(end) || end <= now) return null;
  return Math.ceil((end - now) / DAY);
}

export function daysLeftLabel(n) {
  if (n == null) return "";
  return n <= 1 ? "Last day" : `${n} days left`;
}

// For a path that needs `needDays` days in a row: the last day someone can start and still finish before the close.
// Returns null without a usable close date. `passed` is true once it is too late.
export function startBy(endsAt, needDays, now = Date.now()) {
  if (!endsAt) return null;
  const end = new Date(endsAt).getTime();
  if (!Number.isFinite(end)) return null;
  const last = end - needDays * DAY;
  return { at: last, passed: now > last };
}
