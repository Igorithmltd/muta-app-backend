/**
 * Challenge dates are calendar days in the app's time zone (Africa/Lagos).
 *
 * A challenge is stored from 00:00 of its first day to 23:59:59.999 of its
 * last day, so "is it on today?" is simply startDate <= now <= endDate.
 *
 * Before, a daily challenge's end was the exact same instant as its start,
 * and the app looked for one covering server-midnight: any time on the date
 * (e.g. 11:30) or a time-zone difference meant it never showed, not even on
 * its own day.
 */
const moment = require("moment-timezone");
const { TZ } = require("./streak");

const ymd = /^\d{4}-\d{2}-\d{2}$/;

/** "2026-12-12" or any date → moment at the start of that day in TZ. */
function dayStart(value) {
  if (typeof value === "string" && ymd.test(value)) return moment.tz(value, "YYYY-MM-DD", TZ).startOf("day");
  return moment(value).tz(TZ).startOf("day");
}

/**
 * Normalised { startDate, endDate } for a challenge.
 * Daily: one day unless endDate is given. Weekly: 7 days unless endDate is given.
 * Returns { error } for bad input.
 */
function challengeRange(type, startValue, endValue) {
  if (!startValue) return { error: "startDate is required" };
  const start = dayStart(startValue);
  if (!start.isValid()) return { error: "startDate is not a valid date" };
  let end;
  if (endValue) {
    end = dayStart(endValue);
    if (!end.isValid()) return { error: "endDate is not a valid date" };
    if (end.isBefore(start)) return { error: "endDate must be on or after startDate" };
  } else {
    end = start.clone().add(type === "weekly" ? 6 : 0, "days");
  }
  return { startDate: start.toDate(), endDate: end.clone().endOf("day").toDate() };
}

/** ISO week key in TZ, e.g. "2026-W50". */
const weekKey = (date = new Date()) => moment(date).tz(TZ).format("GGGG-[W]WW");
const lastWeekKey = (now = new Date()) => moment(now).tz(TZ).subtract(1, "week").format("GGGG-[W]WW");

/** Monday 00:00 → Sunday 23:59:59.999 of the current week, in TZ. */
function currentWeek(now = new Date()) {
  const m = moment(now).tz(TZ);
  return { start: m.clone().startOf("isoWeek").toDate(), end: m.clone().endOf("isoWeek").toDate() };
}

/** Today 00:00 → 23:59:59.999 in TZ. */
function today(now = new Date()) {
  const m = moment(now).tz(TZ);
  return { start: m.clone().startOf("day").toDate(), end: m.clone().endOf("day").toDate() };
}

/* ---------- weekly streak: consecutive weeks with the weekly challenge done ---------- */
function effectiveWeeklyStreak(user, now = new Date()) {
  if (!user?.lastWeeklyStreakDate) return 0;
  const last = weekKey(user.lastWeeklyStreakDate);
  if (last === weekKey(now) || last === lastWeekKey(now)) return user.weeklyStreak || 0;
  return 0;
}

function applyWeeklyCompletion(user, now = new Date()) {
  const last = user.lastWeeklyStreakDate ? weekKey(user.lastWeeklyStreakDate) : null;
  if (last === weekKey(now)) return user.weeklyStreak || 1;
  user.weeklyStreak = last === lastWeekKey(now) ? (user.weeklyStreak || 0) + 1 : 1;
  user.lastWeeklyStreakDate = now;
  return user.weeklyStreak;
}

module.exports = {
  challengeRange,
  dayStart,
  weekKey,
  currentWeek,
  today,
  effectiveWeeklyStreak,
  applyWeeklyCompletion,
};
