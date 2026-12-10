/**
 * Daily streak = number of consecutive days (app time zone) on which the user
 * finished the daily challenge.
 *
 * Old behaviour (tester: "streak daily isn't functional"):
 *  - completing one task of several reset the streak to 0;
 *  - a daily challenge that runs over several days could only be done once
 *    (the action stayed "completed"), so the streak never grew;
 *  - missing a day never broke the streak.
 */
const moment = require("moment-timezone");

const TZ = process.env.APP_TIMEZONE || "Africa/Lagos";
const dayKey = (date = new Date()) => moment(date).tz(TZ).format("YYYY-MM-DD");
const yesterdayKey = (now = new Date()) => moment(now).tz(TZ).subtract(1, "day").format("YYYY-MM-DD");

/** Streak to show now: 0 if the last completed day is before yesterday. */
function effectiveDailyStreak(user, now = new Date()) {
  if (!user?.lastDailyStreakDate) return 0;
  const last = dayKey(user.lastDailyStreakDate);
  if (last === dayKey(now) || last === yesterdayKey(now)) return user.dailyStreak || 0;
  return 0;
}

/** Updates user.dailyStreak/lastDailyStreakDate for a challenge finished now. */
function applyDailyCompletion(user, now = new Date()) {
  const last = user.lastDailyStreakDate ? dayKey(user.lastDailyStreakDate) : null;
  const today = dayKey(now);
  if (last === today) return user.dailyStreak || 1; // already counted today
  user.dailyStreak = last === yesterdayKey(now) ? (user.dailyStreak || 0) + 1 : 1;
  user.lastDailyStreakDate = now;
  return user.dailyStreak;
}

module.exports = { dayKey, yesterdayKey, effectiveDailyStreak, applyDailyCompletion, TZ };
