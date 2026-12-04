const mongoose = require("mongoose");
const UserModel = require("../models/user.model");
const WorkoutPlanActionModel = require("../models/workoutPlanAction.model");
const DietActionModel = require("../models/dietAction.model");
const ChallengeActionModel = require("../models/challengeAction.model");
const SleepEntryModel = require("../models/sleep-entry.model");
const WaterEntryModel = require("../models/water-entry.model");
const StepEntryModel = require("../models/step-entry.model");

/**
 * Returns Map<userId string, Date|null> with the most recent recorded
 * activity of each user: workouts, diets, challenges, sleep, water, steps,
 * weight logs and lastActiveAt.
 */
async function getLastActivityMap(userIds) {
  const ids = userIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const result = new Map(ids.map((id) => [String(id), null]));
  if (!ids.length) return result;

  const bump = (id, date) => {
    if (!date) return;
    const key = String(id);
    const cur = result.get(key);
    if (!cur || new Date(date) > cur) result.set(key, new Date(date));
  };

  const lastBy = (Model, field = "updatedAt") =>
    Model.aggregate([
      { $match: { userId: { $in: ids } } },
      { $group: { _id: "$userId", last: { $max: `$${field}` } } },
    ]);

  const [workouts, diets, challenges, sleeps, waters, steps, users] = await Promise.all([
    lastBy(WorkoutPlanActionModel),
    lastBy(DietActionModel),
    lastBy(ChallengeActionModel),
    lastBy(SleepEntryModel, "date"), // these collections have no timestamps
    lastBy(WaterEntryModel, "date"),
    lastBy(StepEntryModel),
    UserModel.find({ _id: { $in: ids } }).select("weights.recordedAt lastActiveAt").lean(),
  ]);

  for (const list of [workouts, diets, challenges, sleeps, waters, steps]) {
    for (const row of list) bump(row._id, row.last);
  }
  for (const u of users) {
    bump(u._id, u.lastActiveAt);
    for (const w of u.weights || []) bump(u._id, w.recordedAt);
  }
  return result;
}

/** Throttled "last seen" update (at most once an hour per user). */
async function touchUserActivity(userId) {
  try {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    await UserModel.updateOne(
      { _id: userId, $or: [{ lastActiveAt: { $lt: hourAgo } }, { lastActiveAt: { $exists: false } }] },
      { $set: { lastActiveAt: new Date() } }
    );
  } catch (e) {
    /* ignore */
  }
}

module.exports = { getLastActivityMap, touchUserActivity };
