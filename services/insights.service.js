const { effectiveDailyStreak } = require("../util/streak");
const BaseService = require("./base");
const UserModel = require("../models/user.model");
const WaterEntryModel = require("../models/water-entry.model");
const SleepEntryModel = require("../models/sleep-entry.model");
const StepEntryModel = require("../models/step-entry.model");
const WorkoutPlanActionModel = require("../models/workoutPlanAction.model");
const { touchUserActivity } = require("../util/activity");

const WATER_GOAL_LITRES = Number(process.env.DAILY_WATER_GOAL_LITRES || 2.5);
const SLEEP_GOAL_HOURS = Number(process.env.DAILY_SLEEP_GOAL_HOURS || 7);
const STEP_GOAL = Number(process.env.DAILY_STEP_GOAL || 8000);

const todayMidnight = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const isoDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/**
 * Quick Stats that prescribe an action (#7).
 * Each insight carries an `action` the app turns into a button
 * (log_water, log_sleep, log_weight, continue_workout, browse_workouts,
 * daily_challenge, sync_steps) plus a `priority` so the most useful one is
 * shown first.
 */
class InsightsService extends BaseService {
  async quickStats(req) {
    try {
      const userId = req.user.id;
      touchUserActivity(userId);
      const user = await UserModel.findById(userId).select("firstName weights weight dailyStreak lastDailyStreakDate").lean();
      if (!user) return BaseService.sendFailedResponse({ error: "User not found" }, 404);

      const midnight = todayMidnight();
      const yesterday = new Date(midnight.getTime() - 86400000);

      const [water, sleep, steps, activePlan] = await Promise.all([
        WaterEntryModel.findOne({ userId, date: midnight }).lean(),
        SleepEntryModel.findOne({ userId, date: { $gte: yesterday } }).sort({ date: -1 }).lean(),
        StepEntryModel.findOne({ userId, date: isoDay() }).lean(),
        WorkoutPlanActionModel.findOne({ userId, status: "in-progress" })
          .sort({ updatedAt: -1 })
          .populate("workoutPlanId", "title image")
          .lean(),
      ]);

      const insights = [];
      const litres = water?.litres || 0;
      const waterPct = Math.min(Math.round((litres / WATER_GOAL_LITRES) * 100), 100);
      insights.push({
        key: "water",
        title: "Hydration",
        value: `${litres}L / ${WATER_GOAL_LITRES}L`,
        progress: waterPct,
        status: waterPct >= 100 ? "good" : waterPct >= 50 ? "ok" : "attention",
        message:
          waterPct >= 100
            ? "Great job — you've hit today's water goal."
            : `Drink ${Math.max(WATER_GOAL_LITRES - litres, 0).toFixed(1)}L more to reach today's goal.`,
        action: waterPct >= 100 ? null : { type: "log_water", label: "Log water" },
        priority: waterPct >= 100 ? 9 : 3,
      });

      const hours = sleep?.hours;
      insights.push({
        key: "sleep",
        title: "Sleep",
        value: hours != null ? `${hours}h` : "Not logged",
        progress: hours != null ? Math.min(Math.round((hours / SLEEP_GOAL_HOURS) * 100), 100) : 0,
        status: hours == null ? "attention" : hours >= SLEEP_GOAL_HOURS ? "good" : "ok",
        message:
          hours == null
            ? "Log last night's sleep to see how rest affects your progress."
            : hours >= SLEEP_GOAL_HOURS
            ? "Well rested — a good day for a harder workout."
            : `You slept ${hours}h. Aim for ${SLEEP_GOAL_HOURS}h tonight; keep today's workout moderate.`,
        action: hours == null ? { type: "log_sleep", label: "Log sleep" } : null,
        priority: hours == null ? 4 : 8,
      });

      const weights = [...(user.weights || [])].sort((a, b) => new Date(a.recordedAt) - new Date(b.recordedAt));
      const lastW = weights[weights.length - 1];
      const prevW = weights.length > 1 ? weights[weights.length - 2] : null;
      const daysSinceWeigh = lastW ? Math.floor((Date.now() - new Date(lastW.recordedAt)) / 86400000) : null;
      const change = lastW && prevW ? Number(lastW.value) - Number(prevW.value) : null;
      insights.push({
        key: "weight",
        title: "Weight",
        value: lastW ? `${lastW.value}${lastW.unit || "kg"}` : "Not logged",
        change: change != null ? Math.round(change * 10) / 10 : null,
        status: daysSinceWeigh == null || daysSinceWeigh >= 7 ? "attention" : "good",
        message:
          daysSinceWeigh == null
            ? "Log your weight to start tracking progress."
            : daysSinceWeigh >= 7
            ? `It's been ${daysSinceWeigh} days since your last weigh-in. Update it to keep your trend accurate.`
            : change != null && change < 0
            ? `Down ${Math.abs(change).toFixed(1)}${lastW.unit || "kg"} since last time — keep going!`
            : change != null && change > 0
            ? `Up ${change.toFixed(1)}${lastW.unit || "kg"} since last time. A diet plan can help.`
            : "Your weight is steady.",
        action: daysSinceWeigh == null || daysSinceWeigh >= 7 ? { type: "log_weight", label: "Log weight" } : null,
        priority: daysSinceWeigh == null || daysSinceWeigh >= 7 ? 2 : 7,
      });

      const plan = activePlan?.workoutPlanId;
      const workedOutToday = activePlan && new Date(activePlan.updatedAt) >= midnight;
      insights.push({
        key: "workout",
        title: "Workout",
        value: plan ? plan.title : "No active plan",
        status: workedOutToday ? "good" : "attention",
        message: plan
          ? workedOutToday
            ? "Workout done today. Nice!"
            : `You haven't trained today. Continue "${plan.title}".`
          : "Pick a workout plan to get a daily routine.",
        action: plan
          ? workedOutToday
            ? null
            : { type: "continue_workout", label: "Continue workout", id: String(plan._id) }
          : { type: "browse_workouts", label: "Find a plan" },
        priority: workedOutToday ? 6 : 1,
      });

      const streak = effectiveDailyStreak(user);
      insights.push({
        key: "streak",
        title: "Daily streak",
        value: `${streak} day${streak === 1 ? "" : "s"}`,
        status: streak > 0 ? "good" : "attention",
        message:
          streak > 0
            ? "Complete today's challenge to keep your streak alive."
            : "Complete today's challenge to start a streak.",
        action: { type: "daily_challenge", label: "Today's challenge" },
        priority: 5,
      });

      if (steps) {
        insights.push({
          key: "steps",
          title: "Steps",
          value: `${steps.steps} / ${steps.goal || STEP_GOAL}`,
          progress: Math.min(Math.round((steps.steps / (steps.goal || STEP_GOAL)) * 100), 100),
          status: steps.steps >= (steps.goal || STEP_GOAL) ? "good" : "ok",
          message:
            steps.steps >= (steps.goal || STEP_GOAL)
              ? "Step goal reached!"
              : `${(steps.goal || STEP_GOAL) - steps.steps} steps to go today.`,
          action: null,
          priority: 6,
        });
      }

      insights.sort((a, b) => a.priority - b.priority);
      return BaseService.sendSuccessResponse({
        message: {
          headline: insights.find((i) => i.action)?.message || "You're on track today. Keep it up!",
          insights,
        },
      });
    } catch (error) {
      console.error("quickStats error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /** #34 — steps synced from the device (Health Connect / HealthKit). */
  async logSteps(req) {
    try {
      const userId = req.user.id;
      const steps = Number(req.body?.steps);
      const date = req.body?.date || isoDay();
      if (!Number.isFinite(steps) || steps < 0) {
        return BaseService.sendFailedResponse({ error: "steps must be a positive number" });
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return BaseService.sendFailedResponse({ error: "date must be YYYY-MM-DD" });
      }
      const entry = await StepEntryModel.findOneAndUpdate(
        { userId, date },
        { steps: Math.round(steps), ...(req.body?.goal ? { goal: Number(req.body.goal) } : {}) },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      touchUserActivity(userId);
      return BaseService.sendSuccessResponse({ message: entry });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async getSteps(req) {
    try {
      const userId = req.query.userId || req.user.id;
      const days = Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 90);
      const from = new Date();
      from.setDate(from.getDate() - (days - 1));
      const entries = await StepEntryModel.find({ userId, date: { $gte: isoDay(from) } })
        .sort({ date: 1 })
        .lean();
      const today = entries.find((e) => e.date === isoDay()) || { steps: 0, goal: STEP_GOAL, date: isoDay() };
      return BaseService.sendSuccessResponse({ message: { today, history: entries } });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }
}

module.exports = InsightsService;
