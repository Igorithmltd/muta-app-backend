const mongoose = require("mongoose");
const BaseService = require("./base");
const UserModel = require("../models/user.model");
const SubscriptionModel = require("../models/subscription.model");
const ChatRoomModel = require("../models/chatModel");
const { getLastActivityMap } = require("../util/activity");
const { notifyUser } = require("../util/notify");

const MAX_COACHES = Number(process.env.MAX_COACHES_PER_SUBSCRIPTION || 3);
const COACH_FIELDS = "firstName lastName email image specialty yearsOfExperience isVerifiedCoach location";

async function activeSubscriptionFor(userId) {
  const now = new Date();
  return SubscriptionModel.findOne({
    user: userId,
    status: "active",
    $or: [{ currentPeriodEnd: { $gt: now } }, { currentPeriodEnd: { $exists: false } }],
  }).sort({ createdAt: -1 });
}

async function ensurePrivateChat(userId, coachId) {
  let chat = await ChatRoomModel.findOne({
    type: "private",
    participants: { $all: [userId, coachId] },
  });
  if (!chat) {
    chat = await ChatRoomModel.create({ type: "private", participants: [userId, coachId] });
  }
  return chat;
}

function coachIdsOf(subscription) {
  const ids = [];
  if (subscription.coachId) ids.push(String(subscription.coachId._id || subscription.coachId));
  for (const c of subscription.coaches || []) {
    const id = String(c.coach?._id || c.coach);
    if (c.coach && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

class CoachService extends BaseService {
  /* ---------------- Coach side ---------------- */

  /** #1 — coaches can add/remove specialties after approval. */
  async updateSpecialties(req) {
    try {
      const { specialty } = req.body || {};
      if (!Array.isArray(specialty) || !specialty.length) {
        return BaseService.sendFailedResponse({ error: "Provide at least one specialty" });
      }
      const list = [...new Set(specialty.map((s) => String(s).trim()).filter(Boolean))];
      if (list.length > 10) {
        return BaseService.sendFailedResponse({ error: "You can have up to 10 specialties" });
      }
      const coach = await UserModel.findOneAndUpdate(
        { _id: req.user.id, userType: "coach" },
        { specialty: list },
        { new: true }
      ).select("-password -otp -emailToken");
      if (!coach) return BaseService.sendFailedResponse({ error: "Coach not found" }, 404);
      return BaseService.sendSuccessResponse({ message: "Specialties updated", data: coach });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /** #3 — clients with no recorded activity for `days` days (default 3). */
  async inactiveClients(req) {
    try {
      const coachId = req.user.id;
      const days = Math.max(parseInt(req.query.days, 10) || 3, 1);
      const clients = await CoachService.clientsOf(coachId);
      const activity = await getLastActivityMap(clients.map((c) => c._id));
      const now = Date.now();

      const list = clients
        .map((c) => {
          const last = activity.get(String(c._id));
          const daysInactive = last ? Math.floor((now - last.getTime()) / 86400000) : null;
          return { ...c, lastActivityAt: last, daysInactive };
        })
        .filter((c) => c.daysInactive === null || c.daysInactive >= days)
        .sort((a, b) => (b.daysInactive ?? 9999) - (a.daysInactive ?? 9999));

      return BaseService.sendSuccessResponse({
        message: list,
        thresholdDays: days,
        totalClients: clients.length,
      });
    } catch (error) {
      console.error("inactiveClients error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  static async clientsOf(coachId) {
    const now = new Date();
    const subs = await SubscriptionModel.find({
      status: "active",
      $and: [
        { $or: [{ coachId }, { "coaches.coach": coachId }] },
        { $or: [{ currentPeriodEnd: { $gte: now } }, { currentPeriodEnd: { $exists: false } }] },
      ],
    })
      .populate("user", "firstName lastName email image phoneNumber deviceToken")
      .lean();
    const seen = new Set();
    return subs
      .map((s) => s.user)
      .filter((u) => u && !seen.has(String(u._id)) && seen.add(String(u._id)))
      .map(({ deviceToken, ...u }) => u);
  }

  /* ---------------- Premium user side (#10, #11) ---------------- */

  /** Coaches the Premium user is subscribed to, each with its chat room. */
  async myCoaches(req) {
    try {
      const userId = req.user.id;
      const sub = await activeSubscriptionFor(userId);
      if (!sub) {
        return BaseService.sendSuccessResponse({
          message: [],
          isPremium: false,
          maxCoaches: MAX_COACHES,
        });
      }

      const ids = coachIdsOf(sub);
      const coaches = await UserModel.find({ _id: { $in: ids }, userType: "coach" })
        .select(COACH_FIELDS)
        .lean();

      const rooms = await ChatRoomModel.find({
        type: "private",
        participants: userId,
      })
        .select("participants")
        .lean();

      const roomFor = (coachId) =>
        rooms.find((r) => r.participants.some((p) => String(p) === String(coachId)));

      const ordered = ids
        .map((id) => coaches.find((c) => String(c._id) === id))
        .filter(Boolean)
        .map((c) => ({
          ...c,
          isPrimary: String(sub.coachId) === String(c._id),
          chatRoomId: roomFor(c._id)?._id || null,
          addedAt:
            (sub.coaches || []).find((x) => String(x.coach) === String(c._id))?.addedAt ||
            sub.startDate,
        }));

      return BaseService.sendSuccessResponse({
        message: ordered,
        isPremium: true,
        maxCoaches: MAX_COACHES,
        canAddMore: ordered.length < MAX_COACHES,
      });
    } catch (error) {
      console.error("myCoaches error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async addCoach(req) {
    try {
      const userId = req.user.id;
      const { coachId } = req.body || {};
      if (!coachId || !mongoose.isValidObjectId(coachId)) {
        return BaseService.sendFailedResponse({ error: "A valid coachId is required" });
      }
      const sub = await activeSubscriptionFor(userId);
      if (!sub) {
        return BaseService.sendFailedResponse({ error: "Subscribe to Premium to access coaches", code: "NOT_PREMIUM" }, 403);
      }
      const coach = await UserModel.findOne({ _id: coachId, userType: "coach" });
      if (!coach) return BaseService.sendFailedResponse({ error: "Coach not found" }, 404);

      const current = coachIdsOf(sub);
      if (current.includes(String(coachId))) {
        const chat = await ensurePrivateChat(userId, coachId);
        return BaseService.sendSuccessResponse({
          message: "You are already subscribed to this coach",
          chatRoomId: chat._id,
        });
      }
      if (current.length >= MAX_COACHES) {
        return BaseService.sendFailedResponse({
          error: `You can be subscribed to up to ${MAX_COACHES} coaches. Remove one to add another.`,
          code: "MAX_COACHES_REACHED",
        });
      }

      if (!sub.coachId) sub.coachId = coach._id;
      sub.coaches.push({ coach: coach._id });
      await sub.save();

      const chat = await ensurePrivateChat(userId, coach._id);
      const user = await UserModel.findById(userId).select("firstName lastName");
      notifyUser(coach._id, {
        title: "New client",
        body: `${user?.firstName || "A Premium user"} ${user?.lastName || ""} added you as a coach.`.trim(),
        type: "coach",
        data: { userId: String(userId), chatRoomId: String(chat._id) },
      });

      return BaseService.sendSuccessResponse({
        message: `${coach.firstName || "Coach"} has been added to your coaches`,
        chatRoomId: chat._id,
      });
    } catch (error) {
      console.error("addCoach error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async removeCoach(req) {
    try {
      const userId = req.user.id;
      const { coachId } = req.params;
      const sub = await activeSubscriptionFor(userId);
      if (!sub) return BaseService.sendFailedResponse({ error: "No active subscription" });

      sub.coaches = (sub.coaches || []).filter((c) => String(c.coach) !== String(coachId));
      if (String(sub.coachId) === String(coachId)) {
        sub.coachId = sub.coaches[0]?.coach || undefined;
      }
      await sub.save();

      return BaseService.sendSuccessResponse({ message: "Coach removed" });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }
}

module.exports = CoachService;
module.exports.coachIdsOf = coachIdsOf;
