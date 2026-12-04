const BaseService = require("./base");
const UserModel = require("../models/user.model");
const CouponModel = require("../models/coupon.model");
const CouponBalanceModel = require("../models/couponBalance");
const PlanModel = require("../models/plan.model");

/**
 * Everything the dedicated Gift page needs in one call (#15):
 * first-time vs returning gifter, counts, history and previous recipients
 * (for "gift again").
 */
class GiftService extends BaseService {
  async giftOverview(req) {
    try {
      const userId = req.user.id;
      const user = await UserModel.findById(userId).select("email phoneNumber");
      if (!user) return BaseService.sendFailedResponse({ error: "User not found" }, 404);

      const phoneDigits = (user.phoneNumber || "").replace(/\D/g, "").slice(-10);
      const receivedOr = [{ recipientUserId: user._id }];
      if (user.email) {
        const esc = user.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        receivedOr.push({ recipientEmail: new RegExp(`^${esc}$`, "i") });
      }
      if (phoneDigits.length === 10) receivedOr.push({ phoneNumber: new RegExp(`${phoneDigits}$`) });

      const [sent, received, balance, plans] = await Promise.all([
        CouponModel.find({ giftedByUserId: userId })
          .sort({ createdAt: -1 })
          .populate("usedByUserId", "firstName lastName email image")
          .lean(),
        CouponModel.find({ $or: receivedOr, giftedByUserId: { $ne: userId } })
          .sort({ createdAt: -1 })
          .populate("giftedByUserId", "firstName lastName email image")
          .lean(),
        CouponBalanceModel.findOne({ userId }).lean(),
        PlanModel.find({}).lean(),
      ]);

      const categoryFor = (paystackPlanCode) => {
        for (const plan of plans) {
          const cat = (plan.categories || []).find((c) => c.paystackSubscriptionId === paystackPlanCode);
          if (cat) return { planId: plan._id, planName: plan.name, categoryId: cat._id, duration: cat.duration, price: cat.price };
        }
        return null;
      };

      const now = Date.now();
      const statusOf = (c) =>
        c.used ? "redeemed" : new Date(c.expiresAt).getTime() < now ? (c.refunded ? "refunded" : "expired") : "pending";

      const decorate = (c) => ({ ...c, status: statusOf(c), plan: categoryFor(c.planId) });

      // Previous recipients, most recent first (deduped by email/phone)
      const recipients = new Map();
      for (const c of sent) {
        const key = (c.recipientEmail || "").toLowerCase() || (c.phoneNumber || "").replace(/\D/g, "").slice(-10);
        if (!key) continue;
        const existing = recipients.get(key);
        if (existing) {
          existing.timesGifted += 1;
          continue;
        }
        recipients.set(key, {
          recipientName: c.recipientName,
          recipientEmail: c.recipientEmail,
          phoneNumber: c.phoneNumber,
          timesGifted: 1,
          lastGiftedAt: c.createdAt,
          lastPlan: categoryFor(c.planId),
          isMutaUser: !!c.usedByUserId || !!c.recipientUserId,
        });
      }

      const sentDecorated = sent.map(decorate);
      return BaseService.sendSuccessResponse({
        message: {
          isFirstTimeGifter: sent.length === 0,
          stats: {
            sent: sent.length,
            received: received.length,
            // gifts I sent that were redeemed + gifts I received and redeemed
            usedBySentRecipients: sent.filter((c) => c.used).length,
            usedByMe: received.filter((c) => c.used && String(c.usedByUserId) === String(userId)).length,
            pendingSent: sentDecorated.filter((c) => c.status === "pending").length,
          },
          couponBalance: balance?.balance || 0,
          previousRecipients: [...recipients.values()],
          sent: sentDecorated,
          received: received.map(decorate),
          howItWorks: [
            "You pay for the gift. A gift code is sent to your friend by email and SMS.",
            "Your friend (the recipient) activates it by entering the code under Profile › Redeem Gift.",
            "If they are already Premium, the gift is added after their current plan.",
            "Codes must be redeemed within 3 months. Unredeemed gifts are refunded to your coupon balance, which is applied automatically to your next gift.",
          ],
        },
      });
    } catch (error) {
      console.error("giftOverview error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }
}

module.exports = GiftService;
