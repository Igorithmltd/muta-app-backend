const cron = require("node-cron");
const SubscriptionModel = require("../../models/subscription.model");
const CouponBalanceModel = require("../../models/couponBalance");
const CouponModel = require("../../models/coupon.model");
const { notifyUser } = require("../../util/notify");

async function runSubscriptionMaintenance() {
  console.log("📆 Running subscription maintenance job...");
  const now = new Date();

  /* 1️⃣ Expire subscriptions whose paid/gifted period is over.
   *    Previously these documents were DELETED (losing history) and
   *    auto-renewing Paystack plans were removed before renewal could land.
   *    Auto-renewing plans are left to the grace-period job in
   *    updatePaystackStatus.js. */
  const expired = await SubscriptionModel.updateMany(
    {
      status: "active",
      currentPeriodEnd: { $lte: now },
      $or: [{ isGift: true }, { cancelAtPeriodEnd: true }],
    },
    { $set: { status: "expired" } }
  );
  console.log(`⛔ Expired ${expired.modifiedCount} subscription(s).`);

  /* 2️⃣ Start scheduled gift subscriptions (gift redeemed while Premium). */
  const due = await SubscriptionModel.find({ status: "scheduled", startDate: { $lte: now } });
  for (const sub of due) {
    await SubscriptionModel.updateMany(
      { user: sub.user, status: "active", _id: { $ne: sub._id } },
      { $set: { status: "expired" } }
    );
    sub.status = "active";
    await sub.save();
    notifyUser(sub.user, {
      title: "Your gifted Premium has started 🎁",
      body: `Enjoy Premium until ${new Date(sub.currentPeriodEnd).toDateString()}.`,
      type: "gift",
    });
  }
  if (due.length) console.log(`🎁 Activated ${due.length} scheduled gift subscription(s).`);

  /* 3️⃣ Remove duplicate pending subscriptions (unchanged behaviour). */
  const duplicates = await SubscriptionModel.aggregate([
    { $match: { status: "pending", paystackSubscriptionId: { $ne: null } } },
    {
      $group: {
        _id: { user: "$user", paystackSubscriptionId: "$paystackSubscriptionId" },
        ids: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);
  let deletedCount = 0;
  for (const dup of duplicates) {
    const result = await SubscriptionModel.deleteMany({ _id: { $in: dup.ids.slice(1) } });
    deletedCount += result.deletedCount;
  }
  console.log(`🧹 Removed ${deletedCount} duplicate pending subscriptions`);

  /* 4️⃣ Refund expired, unredeemed gift coupons to the sender — ONCE.
   *    (Previously the same coupon was refunded again every night.) */
  const expiredCoupons = await CouponModel.find({
    expiresAt: { $lte: now },
    used: false,
    refunded: { $ne: true },
  });
  for (const coupon of expiredCoupons) {
    const claimed = await CouponModel.updateOne(
      { _id: coupon._id, refunded: { $ne: true } },
      { $set: { refunded: true, refundedAt: now } }
    );
    if (!claimed.modifiedCount) continue;

    await CouponBalanceModel.updateOne(
      { userId: coupon.giftedByUserId },
      { $inc: { balance: Number(coupon.amount) || 0 } },
      { upsert: true }
    );
    notifyUser(coupon.giftedByUserId, {
      title: "Gift refunded to your coupon balance",
      body: `Your gift to ${coupon.recipientName || coupon.recipientEmail || "a friend"} was not redeemed in time. ₦${Number(coupon.amount).toLocaleString()} has been added to your coupon balance for your next gift.`,
      type: "gift",
    });
  }
  console.log(`✅ Refunded ${expiredCoupons.length} expired coupon(s).`);
}

// Run daily at midnight
cron.schedule("0 0 * * *", async () => {
  try {
    await runSubscriptionMaintenance();
  } catch (err) {
    console.error("❌ Cron job error:", err);
  }
});

module.exports = { runSubscriptionMaintenance };
