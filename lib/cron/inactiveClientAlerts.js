/**
 * #3 — Alert coaches when a client has not worked out / recorded any
 * activity for INACTIVITY_ALERT_DAYS days (default 3).
 * One digest notification per coach per day; each client is only included
 * once per inactivity streak (re-armed when the client is active again).
 */
const cron = require("node-cron");
const SubscriptionModel = require("../../models/subscription.model");
const InactivityAlertModel = require("../../models/inactivity-alert.model");
const { getLastActivityMap } = require("../../util/activity");
const { notifyUser } = require("../../util/notify");
const { coachIdsOf } = require("../../services/coach.service");

const DAYS = Number(process.env.INACTIVITY_ALERT_DAYS || 3);

async function runInactiveClientAlerts() {
  const now = new Date();
  const subs = await SubscriptionModel.find({
    status: "active",
    $or: [{ currentPeriodEnd: { $gt: now } }, { currentPeriodEnd: { $exists: false } }],
  })
    .populate("user", "firstName lastName")
    .lean();

  const userIds = [...new Set(subs.filter((s) => s.user).map((s) => String(s.user._id)))];
  const activity = await getLastActivityMap(userIds);
  const threshold = now.getTime() - DAYS * 86400000;

  const perCoach = new Map(); // coachId -> [names]
  for (const sub of subs) {
    if (!sub.user) continue;
    const userId = String(sub.user._id);
    const last = activity.get(userId) || sub.startDate || null;
    if (last && new Date(last).getTime() > threshold) continue; // active enough

    for (const coachId of coachIdsOf(sub)) {
      const record = await InactivityAlertModel.findOne({ coachId, userId });
      // already alerted for this inactivity streak
      if (record?.lastAlertAt && (!last || record.lastAlertAt > new Date(last))) continue;

      await InactivityAlertModel.updateOne(
        { coachId, userId },
        { $set: { lastAlertAt: now, lastActivityAt: last } },
        { upsert: true }
      );
      const name = `${sub.user.firstName || ""} ${sub.user.lastName || ""}`.trim() || "A client";
      if (!perCoach.has(coachId)) perCoach.set(coachId, []);
      perCoach.get(coachId).push(name);
    }
  }

  for (const [coachId, names] of perCoach) {
    const body =
      names.length === 1
        ? `${names[0]} hasn't recorded any activity in ${DAYS}+ days. A quick check-in could help.`
        : `${names.slice(0, 3).join(", ")}${names.length > 3 ? ` and ${names.length - 3} more` : ""} haven't recorded any activity in ${DAYS}+ days.`;
    await notifyUser(coachId, {
      title: "Clients need a check-in",
      body,
      type: "coach",
      data: { screen: "inactive_clients" },
    });
  }
  console.log(`🔔 Inactivity alerts sent to ${perCoach.size} coach(es).`);
}

// Every day at 09:00 (server time zone; set TZ=Africa/Lagos on the server)
cron.schedule("0 9 * * *", async () => {
  try {
    await runInactiveClientAlerts();
  } catch (err) {
    console.error("❌ Inactive client alert job error:", err);
  }
});

module.exports = { runInactiveClientAlerts };
