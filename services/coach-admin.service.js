/**
 * Admin: coaches and coach verification.
 *
 * Two separate resources:
 *   - Coaches             GET /admin/coaches, GET /admin/coaches/:coachId
 *                         PUT /admin/coaches/:coachId/revoke-badge | restore-badge
 *   - Verification queue  GET /admin/coach-verifications, GET /admin/coach-verifications/:id
 *                         PUT /admin/coach-verifications/:id/approve | reject
 *
 * Status changes are atomic (the update only matches the expected current
 * status), so two admins clicking at the same time cannot double-process a
 * request. Every change is written to application.history, keeps
 * user.isVerifiedCoach in step, and notifies the coach (in-app/push + email).
 */
const mongoose = require("mongoose");
const BaseService = require("./base");
const UserModel = require("../models/user.model");
const SubscriptionModel = require("../models/subscription.model");
const WorkoutPlanModel = require("../models/workoutPlan.model");
const VerificationApplicationModel = require("../models/verification-applications.model");
const { notifyUser } = require("../util/notify");
const sendEmail = require("../util/emailService");

const SAFE_USER_FIELDS =
  "-password -otp -otpExpiresAt -emailToken -otpPhoneNumber -twoFactorOtp -twoFactorOtpExpiresAt";
const USER_SUMMARY_FIELDS =
  "firstName lastName email phoneNumber image userType specialty yearsOfExperience isVerifiedCoach status createdAt lastActiveAt";

const VERIFICATION_STATUSES = ["pending", "approved", "rejected", "revoked"];
const COACH_VERIFICATION_FILTERS = [...VERIFICATION_STATUSES, "verified", "unverified", "not_submitted", "all"];
const MIN_REASON_LENGTH = 3;

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const isId = (v) => mongoose.Types.ObjectId.isValid(v) && String(new mongoose.Types.ObjectId(v)) === String(v);

const pageParams = (req, defaultLimit = 20) => {
  const page = Math.max(parseInt(req.query?.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query?.limit, 10) || defaultLimit, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

const fail = (error, statusCode = 400) => BaseService.sendFailedResponse({ error }, statusCode);

const searchFilter = (search) => {
  if (!search || !String(search).trim()) return null;
  const rx = new RegExp(escapeRegex(String(search).trim()), "i");
  const or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { phoneNumber: rx }];
  const parts = String(search).trim().split(/\s+/);
  if (parts.length > 1) {
    or.push({
      firstName: new RegExp(escapeRegex(parts[0]), "i"),
      lastName: new RegExp(escapeRegex(parts.slice(1).join(" ")), "i"),
    });
  }
  return { $or: or };
};

/** Human messages for an action that does not fit the current status. */
const conflictMessage = (action, status) => {
  const labels = { pending: "still pending", approved: "already approved", rejected: "already rejected", revoked: "revoked" };
  switch (action) {
    case "approve":
      return status === "revoked"
        ? "This coach's badge was revoked. Use restore-badge to give it back."
        : `This request is ${labels[status] || status} and cannot be approved.`;
    case "reject":
      return `Only pending requests can be rejected. This request is ${labels[status] || status}.`;
    case "revoke":
      return `Only verified coaches can have their badge revoked. This coach's verification is ${labels[status] || status}.`;
    case "restore":
      return `Only revoked badges can be restored. This coach's verification is ${labels[status] || status}.`;
    default:
      return "This action is not allowed in the current state.";
  }
};

const ACTIONS = {
  approve: {
    // Rejected requests can be approved later (admin changed their mind,
    // or the coach sent better documents by another channel).
    from: ["pending", "rejected"],
    to: "approved",
    verified: true,
    historyAction: "approved",
    set: (by, now) => ({ reviewedAt: now, reviewedBy: by }),
    unset: { rejectReason: "", revokeReason: "", revokedAt: "", revokedBy: "" },
    message: "Coach verification approved",
    notify: () => ({
      title: "You're verified!",
      body: "Congratulations! Your coach verification was approved and your badge is now live.",
    }),
  },
  reject: {
    from: ["pending"],
    to: "rejected",
    verified: false,
    reasonRequired: true,
    historyAction: "rejected",
    set: (by, now, reason) => ({ reviewedAt: now, reviewedBy: by, rejectReason: reason }),
    message: "Coach verification rejected",
    notify: (reason) => ({
      title: "Verification not approved",
      body: `Your coach verification was not approved: ${reason}. You can update your documents and apply again.`,
    }),
  },
  revoke: {
    from: ["approved"],
    to: "revoked",
    verified: false,
    reasonRequired: true,
    historyAction: "revoked",
    set: (by, now, reason) => ({ revokedAt: now, revokedBy: by, revokeReason: reason }),
    message: "Verification badge revoked",
    notify: (reason) => ({
      title: "Verification badge revoked",
      body: `Your verification badge has been revoked: ${reason}. Contact support if you think this is a mistake.`,
    }),
  },
  restore: {
    from: ["revoked"],
    to: "approved",
    verified: true,
    historyAction: "restored",
    set: (by, now) => ({ reviewedAt: now, reviewedBy: by }),
    unset: { revokeReason: "", revokedAt: "", revokedBy: "" },
    message: "Verification badge restored",
    notify: () => ({
      title: "Verification badge restored",
      body: "Your coach verification badge has been restored.",
    }),
  },
};

class CoachAdminService extends BaseService {
  /* ================================================================== */
  /* Coaches                                                             */
  /* ================================================================== */

  /**
   * GET /admin/coaches
   * query: search, verification (all|verified|unverified|pending|approved|rejected|revoked|not_submitted),
   *        specialty, status (active|inactive|suspended), sort (newest|oldest|name|clients), page, limit
   */
  async listCoaches(req) {
    try {
      const q = req.query || {};
      const { page, limit, skip } = pageParams(req);
      const verification = q.verification || "all";
      if (!COACH_VERIFICATION_FILTERS.includes(verification)) {
        return fail(`verification must be one of: ${COACH_VERIFICATION_FILTERS.join(", ")}`);
      }

      const match = { userType: "coach" };
      if (q.status) match.status = q.status;
      if (q.specialty) match.specialty = { $regex: new RegExp(`^${escapeRegex(q.specialty)}$`, "i") };
      const search = searchFilter(q.search);
      if (search) Object.assign(match, search);

      const specialMatches = {
        all: null,
        verified: { verificationStatus: "approved", isVerifiedCoach: true },
        unverified: { $or: [{ verificationStatus: { $ne: "approved" } }, { isVerifiedCoach: { $ne: true } }] },
        not_submitted: { verificationStatus: "not_submitted" },
      };
      const verificationMatch =
        verification in specialMatches ? specialMatches[verification] : { verificationStatus: verification };

      const sort =
        {
          oldest: { createdAt: 1 },
          name: { firstName: 1, lastName: 1 },
          clients: { activeClients: -1, createdAt: -1 },
        }[q.sort] || { createdAt: -1 };

      const pipeline = [
        { $match: match },
        {
          $lookup: {
            from: VerificationApplicationModel.collection.name,
            let: { uid: "$_id" },
            pipeline: [
              { $match: { $expr: { $eq: ["$userId", "$$uid"] } } },
              { $sort: { updatedAt: -1 } },
              { $limit: 1 },
              {
                $project: {
                  status: 1,
                  submittedAt: 1,
                  reviewedAt: 1,
                  revokedAt: 1,
                  rejectReason: 1,
                  revokeReason: 1,
                  governmentIssuedId: 1,
                  coachCertificate: 1,
                  submissionCount: 1,
                },
              },
            ],
            as: "verification",
          },
        },
        { $addFields: { verification: { $arrayElemAt: ["$verification", 0] } } },
        { $addFields: { verificationStatus: { $ifNull: ["$verification.status", "not_submitted"] } } },
        ...(verificationMatch ? [{ $match: verificationMatch }] : []),
        {
          $lookup: {
            from: SubscriptionModel.collection.name,
            let: { uid: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$status", "active"] },
                      {
                        $or: [
                          { $eq: ["$coachId", "$$uid"] },
                          { $in: ["$$uid", { $ifNull: ["$coaches.coach", []] }] },
                        ],
                      },
                    ],
                  },
                },
              },
              { $group: { _id: "$user" } },
              { $count: "n" },
            ],
            as: "clientStats",
          },
        },
        { $addFields: { activeClients: { $ifNull: [{ $arrayElemAt: ["$clientStats.n", 0] }, 0] } } },
        {
          $project: {
            clientStats: 0,
            password: 0,
            otp: 0,
            otpExpiresAt: 0,
            emailToken: 0,
            otpPhoneNumber: 0,
            twoFactorOtp: 0,
            twoFactorOtpExpiresAt: 0,
            deviceToken: 0,
          },
        },
        { $sort: sort },
        { $facet: { items: [{ $skip: skip }, { $limit: limit }], total: [{ $count: "n" }] } },
      ];

      const [result] = await UserModel.aggregate(pipeline);
      const items = result?.items || [];
      const total = result?.total?.[0]?.n || 0;

      return BaseService.sendSuccessResponse({
        message: items.map((c) => ({ ...c, isVerifiedCoach: c.verificationStatus === "approved" && c.isVerifiedCoach === true })),
        counts: await this.coachCounts(),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      console.error("listCoaches error:", error);
      return fail(this.server_error_message, 500);
    }
  }

  /** Totals for the coaches page header. */
  async coachCounts() {
    const [total, approvedIds, byStatus] = await Promise.all([
      UserModel.countDocuments({ userType: "coach" }),
      VerificationApplicationModel.distinct("userId", { status: "approved" }),
      VerificationApplicationModel.aggregate([
        { $sort: { updatedAt: -1, _id: -1 } },
        { $group: { _id: "$userId", status: { $first: "$status" } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);
    const verified = approvedIds.length
      ? await UserModel.countDocuments({ _id: { $in: approvedIds }, userType: "coach", isVerifiedCoach: true })
      : 0;
    const map = byStatus.reduce((acc, s) => ({ ...acc, [s._id]: s.count }), {});
    return {
      total,
      verified,
      unverified: Math.max(total - verified, 0),
      pendingRequests: map.pending || 0,
      rejected: map.rejected || 0,
      revoked: map.revoked || 0,
    };
  }

  /** GET /admin/coaches/:coachId — profile, verification + history, clients and plans. */
  async getCoach(req) {
    try {
      const { coachId } = req.params;
      if (!isId(coachId)) return fail("Invalid coach id");

      const coach = await UserModel.findOne({ _id: coachId, userType: "coach" }).select(SAFE_USER_FIELDS).lean();
      if (!coach) return fail("Coach not found", 404);

      const clientFilter = {
        status: "active",
        $or: [{ coachId: coach._id }, { "coaches.coach": coach._id }],
      };
      const [verification, activeSubscriptions, workoutPlans] = await Promise.all([
        VerificationApplicationModel.findOne({ userId: coach._id })
          .sort({ updatedAt: -1 })
          .populate("reviewedBy", "firstName lastName email")
          .populate("revokedBy", "firstName lastName email")
          .populate("history.by", "firstName lastName email")
          .lean(),
        SubscriptionModel.find(clientFilter)
          .select("user planId status startDate endDate currentPeriodEnd createdAt")
          .populate("user", "firstName lastName email image lastActiveAt")
          .sort({ createdAt: -1 })
          .limit(50)
          .lean(),
        WorkoutPlanModel.countDocuments({ createdBy: coach._id }),
      ]);

      const seen = new Set();
      const clients = activeSubscriptions
        .filter((s) => s.user && !seen.has(String(s.user._id)) && seen.add(String(s.user._id)))
        .map((s) => ({ ...s.user, subscribedAt: s.startDate || s.createdAt, subscriptionEnds: s.currentPeriodEnd || s.endDate }));

      const verificationStatus = verification?.status || "not_submitted";
      return BaseService.sendSuccessResponse({
        message: {
          ...coach,
          isVerifiedCoach: verificationStatus === "approved" && coach.isVerifiedCoach === true,
          verificationStatus,
          verification: verification || null,
          stats: { activeClients: clients.length, workoutPlansCreated: workoutPlans },
          clients,
        },
      });
    } catch (error) {
      console.error("getCoach error:", error);
      return fail(this.server_error_message, 500);
    }
  }

  /** PUT /admin/coaches/:coachId/revoke-badge  body: { reason } */
  async revokeBadge(req) {
    return this.changeByCoach(req, "revoke");
  }

  /** PUT /admin/coaches/:coachId/restore-badge  body: { reason? } */
  async restoreBadge(req) {
    return this.changeByCoach(req, "restore");
  }

  async changeByCoach(req, action) {
    try {
      const { coachId } = req.params;
      if (!isId(coachId)) return fail("Invalid coach id");
      const coach = await UserModel.findOne({ _id: coachId, userType: "coach" });
      if (!coach) return fail("Coach not found", 404);
      const application = await VerificationApplicationModel.findOne({ userId: coach._id }).sort({ updatedAt: -1 });
      if (!application) return fail("This coach has never applied for verification", 404);
      return this.applyAction(req, application, coach, action);
    } catch (error) {
      console.error(`coach ${action} error:`, error);
      return fail(this.server_error_message, 500);
    }
  }

  /* ================================================================== */
  /* Verification requests                                               */
  /* ================================================================== */

  /**
   * GET /admin/coach-verifications
   * query: status (pending default | approved | rejected | revoked | all), search, page, limit
   * Pending requests are oldest first (a queue); the others newest first.
   */
  async listVerificationRequests(req) {
    try {
      const q = req.query || {};
      const { page, limit, skip } = pageParams(req);
      const status = q.status || "pending";
      if (![...VERIFICATION_STATUSES, "all"].includes(status)) {
        return fail(`status must be one of: ${[...VERIFICATION_STATUSES, "all"].join(", ")}`);
      }

      // Only the latest request per coach is listed, so a coach who applied
      // twice (old double-submit data) can't sit in two lists at once.
      const latestIds = await this.latestRequestIds();
      const filter = { _id: { $in: latestIds }, ...(status === "all" ? {} : { status }) };
      const search = searchFilter(q.search);
      if (search) {
        const ids = await UserModel.distinct("_id", { userType: "coach", ...search });
        filter.userId = { $in: ids };
      }

      const sort =
        status === "pending"
          ? { submittedAt: 1, createdAt: 1 }
          : { revokedAt: -1, reviewedAt: -1, submittedAt: -1 };

      const [requests, total, counts] = await Promise.all([
        VerificationApplicationModel.find(filter)
          .sort(sort)
          .skip(skip)
          .limit(limit)
          .populate("userId", USER_SUMMARY_FIELDS)
          .populate("reviewedBy", "firstName lastName email")
          .populate("revokedBy", "firstName lastName email")
          .lean(),
        VerificationApplicationModel.countDocuments(filter),
        VerificationApplicationModel.aggregate([
          { $match: { _id: { $in: latestIds } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
      ]);

      const countMap = counts.reduce((acc, c) => ({ ...acc, [c._id]: c.count }), {});
      return BaseService.sendSuccessResponse({
        // `coach` is the populated user; `userId` kept for older clients.
        message: requests.filter((r) => r.userId).map((r) => ({ ...r, coach: r.userId })),
        counts: {
          pending: countMap.pending || 0,
          approved: countMap.approved || 0,
          rejected: countMap.rejected || 0,
          revoked: countMap.revoked || 0,
        },
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      console.error("listVerificationRequests error:", error);
      return fail(this.server_error_message, 500);
    }
  }

  /** Id of the most recent request of every coach. */
  async latestRequestIds() {
    const rows = await VerificationApplicationModel.aggregate([
      { $sort: { updatedAt: -1, _id: -1 } },
      { $group: { _id: "$userId", id: { $first: "$_id" } } },
    ]);
    return rows.map((r) => r.id);
  }

  /** GET /admin/coach-verifications/:id */
  async getVerificationRequest(req) {
    try {
      const { id } = req.params;
      if (!isId(id)) return fail("Invalid request id");
      const request = await VerificationApplicationModel.findById(id)
        .populate("userId", USER_SUMMARY_FIELDS)
        .populate("reviewedBy", "firstName lastName email")
        .populate("revokedBy", "firstName lastName email")
        .populate("history.by", "firstName lastName email")
        .lean();
      if (!request) return fail("Verification request not found", 404);
      return BaseService.sendSuccessResponse({ message: { ...request, coach: request.userId } });
    } catch (error) {
      console.error("getVerificationRequest error:", error);
      return fail(this.server_error_message, 500);
    }
  }

  /** PUT /admin/coach-verifications/:id/approve */
  async approveRequest(req) {
    return this.changeByRequest(req, "approve");
  }

  /** PUT /admin/coach-verifications/:id/reject  body: { reason } */
  async rejectRequest(req) {
    return this.changeByRequest(req, "reject");
  }

  async changeByRequest(req, action) {
    try {
      const { id } = req.params;
      if (!isId(id)) return fail("Invalid request id");
      const application = await VerificationApplicationModel.findById(id);
      if (!application) return fail("Verification request not found", 404);
      const coach = await UserModel.findOne({ _id: application.userId, userType: "coach" });
      if (!coach) return fail("The coach for this request no longer exists", 404);
      return this.applyAction(req, application, coach, action);
    } catch (error) {
      console.error(`verification ${action} error:`, error);
      return fail(this.server_error_message, 500);
    }
  }

  /**
   * Legacy entry point keyed by the coach's user id
   * (/users/coach-verification-approve|reject/:userId).
   */
  async changeByUserId(req, action) {
    return this.changeByCoach({ ...req, params: { coachId: req.params.userId } }, action);
  }

  /* ================================================================== */
  /* The one place a status changes                                      */
  /* ================================================================== */
  async applyAction(req, application, coach, action) {
    const rule = ACTIONS[action];
    if (!rule) return fail("Unknown action");

    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    if (rule.reasonRequired && reason.length < MIN_REASON_LENGTH) {
      return fail(`A reason is required to ${action} (at least ${MIN_REASON_LENGTH} characters). The coach will see it.`);
    }
    if (reason.length > 500) return fail("Reason must be 500 characters or fewer");

    if (!rule.from.includes(application.status)) {
      return fail(conflictMessage(action, application.status), 409);
    }

    const now = new Date();
    const by = req.user.id;
    const update = {
      $set: { status: rule.to, ...rule.set(by, now, reason) },
      $push: { history: { action: rule.historyAction, status: rule.to, by, reason: reason || undefined, at: now } },
    };
    if (rule.unset) update.$unset = rule.unset;

    // Atomic: only succeeds if nobody changed the status in the meantime.
    const updated = await VerificationApplicationModel.findOneAndUpdate(
      { _id: application._id, status: { $in: rule.from } },
      update,
      { new: true }
    );
    if (!updated) {
      const current = await VerificationApplicationModel.findById(application._id).select("status").lean();
      return fail(conflictMessage(action, current?.status || "changed"), 409);
    }

    await UserModel.updateOne({ _id: coach._id }, { $set: { isVerifiedCoach: rule.verified } });

    const { title, body } = rule.notify(reason);
    notifyUser(coach._id, {
      title,
      body,
      type: "coach",
      data: { verificationStatus: rule.to, applicationId: String(updated._id) },
    });
    if (coach.email) {
      sendEmail({
        to: coach.email,
        subject: title,
        html: `<p>Hi ${coach.firstName || "Coach"},</p><p>${body}</p><p>— The MutaFit team</p>`,
      }).catch(() => {});
    }

    return BaseService.sendSuccessResponse({
      message: rule.message,
      data: {
        ...(updated.toObject ? updated.toObject() : updated),
        coach: { _id: coach._id, firstName: coach.firstName, lastName: coach.lastName, email: coach.email, isVerifiedCoach: rule.verified },
      },
    });
  }
}

CoachAdminService.VERIFICATION_STATUSES = VERIFICATION_STATUSES;
CoachAdminService.ACTIONS = ACTIONS;
module.exports = CoachAdminService;
