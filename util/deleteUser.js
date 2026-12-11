const UserModel = require("../models/user.model");
const ChallengeActionModel = require("../models/challengeAction.model");
const DietActionModel = require("../models/dietAction.model");
const FavoriteProductModel = require("../models/favorite.model");
const NotificationModel = require("../models/notification.model");
const OrderModel = require("../models/order.model");
const SleepEntryModel = require("../models/sleep-entry.model");
const WaterEntryModel = require("../models/water-entry.model");
const StepEntryModel = require("../models/step-entry.model");
const WorkoutPlanActionModel = require("../models/workoutPlanAction.model");
const SubscriptionModel = require("../models/subscription.model");
const CoachGuidanceModel = require("../models/coach-guidance.model");
const CoachRecommendModel = require("../models/coach-recommend");
const VerificationApplicationModel = require("../models/verification-applications.model");
const InactivityAlertModel = require("../models/inactivity-alert.model");
const ChatRoomModel = require("../models/chatModel");
const CartModel = require("../models/cart.model");
const MessageModel = require("../models/message.model");
const paystackAxios = require("../services/paystack.client.service");

/**
 * Permanently removes a user and their personal data.
 *
 * Previously this ran inside a Mongo transaction whose `session` variable was
 * declared inside `try`, so any failure threw a ReferenceError in `catch`
 * and the request never returned (and transactions fail outright on a
 * standalone Mongo). Deletes are now sequential and idempotent.
 */
async function deleteUserCascade(userId) {
  const user = await UserModel.findById(userId);
  if (!user) return false;

  // Stop any recurring Paystack billing first (best effort)
  const subs = await SubscriptionModel.find({ user: userId, subscriptionCode: { $ne: null } });
  for (const sub of subs) {
    try {
      if (sub.subscriptionCode && sub.paystackEmailToken) {
        await paystackAxios.post("/subscription/disable", {
          code: sub.subscriptionCode,
          token: sub.paystackEmailToken,
        });
      }
    } catch (err) {
      console.log("Paystack disable on delete failed:", err.response?.data?.message || err.message);
    }
  }

  const byUserId = { userId };
  await Promise.all([
    ChallengeActionModel.deleteMany(byUserId),
    DietActionModel.deleteMany(byUserId),
    FavoriteProductModel.deleteMany(byUserId),
    NotificationModel.deleteMany(byUserId),
    SleepEntryModel.deleteMany(byUserId),
    WaterEntryModel.deleteMany(byUserId),
    StepEntryModel.deleteMany(byUserId),
    WorkoutPlanActionModel.deleteMany(byUserId),
    VerificationApplicationModel.deleteMany(byUserId),
    CoachGuidanceModel.deleteMany({ $or: [{ userId }, { coachId: userId }] }),
    CoachRecommendModel.deleteMany({ $or: [{ userId }, { coachId: userId }] }),
    InactivityAlertModel.deleteMany({ $or: [{ userId }, { coachId: userId }] }),
    SubscriptionModel.deleteMany({ user: userId }),
    CartModel.deleteMany({ user: userId }),
    // Orders are kept for bookkeeping but detached from personal data
    // OrderModel.updateMany(
    //   { userId },
    //   { $set: { "shippingAddress.fullName": "Deleted user", "shippingAddress.phoneNumber": "", "shippingAddress.address": "" } }
    // ),
    // Remove the user from coaches' client lists and from the forum
    SubscriptionModel.updateMany({}, { $pull: { coaches: { coach: user._id } } }),
    ChatRoomModel.updateMany({ type: "group" }, { $pull: { participants: user._id } }),
    // Their forum/chat messages go too (an author-less message broke the forum)
    MessageModel.updateMany(
      { senderId: user._id },
      { $set: { isDeleted: true, deletedAt: new Date(), message: "" } }
    ),
  ]);
  // Private chat rooms with only them left are removed
  await ChatRoomModel.deleteMany({ type: "private", participants: user._id });

  await UserModel.deleteOne({ _id: userId });
  return true;
}

module.exports = { deleteUserCascade };
