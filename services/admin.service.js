const mongoose = require("mongoose");
const BaseService = require("./base");
const UserModel = require("../models/user.model");
const SubscriptionModel = require("../models/subscription.model");
const OrderModel = require("../models/order.model");
const DietModel = require("../models/diet.model");
const WorkoutPlanModel = require("../models/workoutPlan.model");
const MessageModel = require("../models/message.model");
const ProductModel = require("../models/product.model");
const VerificationApplicationModel = require("../models/verification-applications.model");
const validateData = require("../util/validate");
const { ADMIN_ROLES, resolveAdminRole } = require("../middlewares/adminAuth");
const { notifyUser } = require("../util/notify");
const { deleteUserCascade } = require("../util/deleteUser");

const SAFE_USER_FIELDS = "-password -otp -otpExpiresAt -emailToken -otpPhoneNumber -twoFactorOtp -twoFactorOtpExpiresAt";

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const pageParams = (req, defaultLimit = 20) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit, 10) || defaultLimit, 100);
  return { page, limit, skip: (page - 1) * limit };
};

const permissionsFor = (role) => ({
  role,
  canManageAdmins: role === ADMIN_ROLES.SUPER_ADMIN,
  canModifyUsers: role === ADMIN_ROLES.SUPER_ADMIN,
  canViewUsers: true,
  canManageContent: true, // plans, diets, products, nuggets, challenges
  canManageOrders: true,
  canModerateForum: true,
  canReviewCoaches: true,
});

class AdminService extends BaseService {
  /* ------------------------------------------------------------------ */
  /* Current admin                                                       */
  /* ------------------------------------------------------------------ */
  async getMe(req) {
    try {
      const admin = await UserModel.findById(req.user.id).select(SAFE_USER_FIELDS);
      if (!admin) return BaseService.sendFailedResponse({ error: "Admin not found" }, 404);
      const role = resolveAdminRole(admin);
      return BaseService.sendSuccessResponse({
        message: { ...admin.toObject(), adminRole: role, permissions: permissionsFor(role) },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Admin management (super admin only)  — #18                          */
  /* ------------------------------------------------------------------ */
  async listAdmins(req) {
    try {
      const admins = await UserModel.find({ userType: "admin" })
        .select(SAFE_USER_FIELDS)
        .sort({ createdAt: -1 })
        .lean();
      return BaseService.sendSuccessResponse({
        message: admins.map((a) => ({ ...a, adminRole: resolveAdminRole(a) })),
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async createAdmin(req) {
    try {
      const post = req.body;
      const validateResult = validateData(
        post,
        {
          email: "email|required",
          password: "string|required|min:8",
          firstName: "string|required",
          lastName: "string|required",
          adminRole: "string|required|in:super_admin,admin",
          phoneNumber: "string",
        },
        {
          required: ":attribute is required",
          "min.password": "Password must be at least 8 characters",
          "in.adminRole": "adminRole must be super_admin or admin",
        }
      );
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const email = String(post.email).toLowerCase().trim();
      const exists = await UserModel.findOne({ email });
      if (exists) {
        return BaseService.sendFailedResponse({ error: "A user with this email already exists" });
      }

      const admin = await UserModel.create({
        email,
        password: post.password,
        firstName: post.firstName,
        lastName: post.lastName,
        phoneNumber: post.phoneNumber,
        userType: "admin",
        adminRole: post.adminRole,
        isAdminActive: true,
        isVerified: true,
        isRegistrationComplete: true,
        servicePlatform: "local",
        status: "active",
        createdByAdmin: req.user.id,
      });

      const result = admin.toObject();
      delete result.password;
      return BaseService.sendSuccessResponse({ message: "Admin created successfully", data: result });
    } catch (error) {
      console.error("createAdmin error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async updateAdmin(req) {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return BaseService.sendFailedResponse({ error: "Invalid admin id" });
      }
      const admin = await UserModel.findOne({ _id: id, userType: "admin" });
      if (!admin) return BaseService.sendFailedResponse({ error: "Admin not found" }, 404);

      const { adminRole, isAdminActive, firstName, lastName, phoneNumber, password } = req.body;

      const demotingOrDisabling =
        (adminRole && adminRole !== ADMIN_ROLES.SUPER_ADMIN) || isAdminActive === false;
      if (demotingOrDisabling && resolveAdminRole(admin) === ADMIN_ROLES.SUPER_ADMIN) {
        if (String(admin._id) === String(req.user.id)) {
          return BaseService.sendFailedResponse({
            error: "You cannot demote or deactivate your own super admin account",
          });
        }
        if (await this.#isLastSuperAdmin(admin._id)) {
          return BaseService.sendFailedResponse({
            error: "There must be at least one active super admin",
          });
        }
      }

      if (adminRole) {
        if (!Object.values(ADMIN_ROLES).includes(adminRole)) {
          return BaseService.sendFailedResponse({ error: "adminRole must be super_admin or admin" });
        }
        admin.adminRole = adminRole;
      }
      if (typeof isAdminActive === "boolean") admin.isAdminActive = isAdminActive;
      if (firstName) admin.firstName = firstName;
      if (lastName) admin.lastName = lastName;
      if (phoneNumber) admin.phoneNumber = phoneNumber;
      if (password) {
        if (String(password).length < 8) {
          return BaseService.sendFailedResponse({ error: "Password must be at least 8 characters" });
        }
        admin.password = password;
      }
      await admin.save();

      const result = admin.toObject();
      delete result.password;
      return BaseService.sendSuccessResponse({ message: "Admin updated successfully", data: result });
    } catch (error) {
      console.error("updateAdmin error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async deleteAdmin(req) {
    try {
      const { id } = req.params;
      if (String(id) === String(req.user.id)) {
        return BaseService.sendFailedResponse({ error: "You cannot delete your own account" });
      }
      const admin = await UserModel.findOne({ _id: id, userType: "admin" });
      if (!admin) return BaseService.sendFailedResponse({ error: "Admin not found" }, 404);
      if (resolveAdminRole(admin) === ADMIN_ROLES.SUPER_ADMIN && (await this.#isLastSuperAdmin(admin._id))) {
        return BaseService.sendFailedResponse({ error: "There must be at least one active super admin" });
      }
      await UserModel.deleteOne({ _id: admin._id });
      return BaseService.sendSuccessResponse({ message: "Admin deleted successfully" });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async #isLastSuperAdmin(excludeId) {
    const others = await UserModel.countDocuments({
      _id: { $ne: excludeId },
      userType: "admin",
      isAdminActive: { $ne: false },
      $or: [{ adminRole: ADMIN_ROLES.SUPER_ADMIN }, { adminRole: { $exists: false } }],
    });
    return others === 0;
  }

  /* ------------------------------------------------------------------ */
  /* Users — view (all admins) / modify (super admin only)               */
  /* ------------------------------------------------------------------ */
  async listUsers(req) {
    try {
      const { page, limit, skip } = pageParams(req);
      const { userType, status, search, verifiedCoach } = req.query;

      const filter = { userType: { $ne: "admin" } };
      if (userType && userType !== "admin") filter.userType = userType;
      if (status) filter.status = status;
      if (verifiedCoach !== undefined) filter.isVerifiedCoach = verifiedCoach === "true";
      if (search) {
        const regex = new RegExp(escapeRegex(search), "i");
        filter.$or = [{ firstName: regex }, { lastName: regex }, { email: regex }, { phoneNumber: regex }];
      }

      const [users, total] = await Promise.all([
        UserModel.find(filter).select(SAFE_USER_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        UserModel.countDocuments(filter),
      ]);

      return BaseService.sendSuccessResponse({
        message: users,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async getUserDetails(req) {
    try {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) return BaseService.sendFailedResponse({ error: "Invalid user id" });

      const user = await UserModel.findOne({ _id: id, userType: { $ne: "admin" } }).select(SAFE_USER_FIELDS).lean();
      if (!user) return BaseService.sendFailedResponse({ error: "User not found" }, 404);

      const [subscription, ordersCount, verification] = await Promise.all([
        SubscriptionModel.findOne({ user: id, status: { $in: ["active", "scheduled"] } })
          .populate("planId")
          .populate("coachId", "firstName lastName email image")
          .populate("coaches.coach", "firstName lastName email image")
          .lean(),
        OrderModel.countDocuments({ userId: id }),
        user.userType === "coach" ? VerificationApplicationModel.findOne({ userId: id }).lean() : null,
      ]);

      return BaseService.sendSuccessResponse({
        message: { ...user, subscription, ordersCount, coachVerification: verification },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  // super admin only
  async updateUser(req) {
    try {
      const { id } = req.params;
      const user = await UserModel.findOne({ _id: id, userType: { $ne: "admin" } });
      if (!user) return BaseService.sendFailedResponse({ error: "User not found" }, 404);

      const allowed = ["firstName", "lastName", "phoneNumber", "gender", "age", "location", "specialty", "yearsOfExperience", "fitnessLevel", "focusArea"];
      for (const key of allowed) {
        if (req.body[key] !== undefined) user[key] = req.body[key];
      }
      await user.save();

      const result = user.toObject();
      delete result.password;
      return BaseService.sendSuccessResponse({ message: "User updated successfully", data: result });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  // super admin only
  async updateUserStatus(req) {
    try {
      const { id } = req.params;
      const { status } = req.body;
      if (!["active", "inactive", "suspended"].includes(status)) {
        return BaseService.sendFailedResponse({ error: "status must be active, inactive or suspended" });
      }
      const user = await UserModel.findOneAndUpdate(
        { _id: id, userType: { $ne: "admin" } },
        { status },
        { new: true }
      ).select(SAFE_USER_FIELDS);
      if (!user) return BaseService.sendFailedResponse({ error: "User not found" }, 404);
      return BaseService.sendSuccessResponse({ message: `User is now ${status}`, data: user });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  // super admin only
  async deleteUser(req) {
    try {
      const { id } = req.params;
      const user = await UserModel.findOne({ _id: id, userType: { $ne: "admin" } });
      if (!user) return BaseService.sendFailedResponse({ error: "User not found" }, 404);
      await deleteUserCascade(user._id);
      return BaseService.sendSuccessResponse({ message: "User deleted successfully" });
    } catch (error) {
      console.error("admin deleteUser error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Dashboard quick stats — #28 (accurate, computed live)               */
  /* ------------------------------------------------------------------ */
  async dashboardStats() {
    try {
      const now = new Date();
      const [
        totalUsers,
        totalCoaches,
        verifiedCoachIds,
        pendingVerifications,
        revokedCoaches,
        totalDietPlans,
        totalWorkoutPlans,
        totalProducts,
        activeSubscriptions,
        ordersByStatus,
        flaggedMessages,
      ] = await Promise.all([
        UserModel.countDocuments({ userType: "user" }),
        UserModel.countDocuments({ userType: "coach" }),
        VerificationApplicationModel.distinct("userId", { status: "approved" }),
        VerificationApplicationModel.countDocuments({ status: "pending" }),
        VerificationApplicationModel.countDocuments({ status: "revoked" }),
        DietModel.countDocuments(),
        WorkoutPlanModel.countDocuments({ visibility: { $ne: "private" } }),
        ProductModel.countDocuments(),
        SubscriptionModel.countDocuments({
          status: "active",
          $or: [{ currentPeriodEnd: { $gt: now } }, { currentPeriodEnd: { $exists: false } }],
        }),
        OrderModel.aggregate([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
        MessageModel.countDocuments({ isFlagged: true, isDeleted: { $ne: true } }),
      ]);

      // A coach counts as verified only if the application is approved AND
      // the coach account still exists and is flagged verified.
      const totalVerifiedCoaches = await UserModel.countDocuments({
        _id: { $in: verifiedCoachIds },
        userType: "coach",
        isVerifiedCoach: true,
      });

      const orders = ordersByStatus.reduce((acc, o) => ({ ...acc, [o._id]: o.count }), {});

      return BaseService.sendSuccessResponse({
        message: {
          totalUsers,
          totalCoaches,
          totalVerifiedCoaches,
          pendingVerifications,
          revokedCoaches,
          totalDietPlans,
          totalWorkoutPlans,
          totalProducts,
          activeSubscriptions,
          flaggedMessages,
          orders: {
            pending: orders.pending || 0,
            processing: orders.processing || 0,
            shipped: orders.shipped || 0,
            delivered: orders.delivered || 0,
            cancelled: orders.cancelled || 0,
          },
          totalPendingOrders: (orders.pending || 0) + (orders.processing || 0),
          generatedAt: now,
        },
      });
    } catch (error) {
      console.error("dashboardStats error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Coaches — #24 / #25                                                  */
  /* ------------------------------------------------------------------ */
  async listCoachApplications(req) {
    try {
      const { page, limit, skip } = pageParams(req);
      const status = req.query.status || "pending";
      const filter = status === "all" ? {} : { status };

      const [applications, total, counts] = await Promise.all([
        VerificationApplicationModel.find(filter)
          .sort({ reviewedAt: -1, submittedAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate("userId", SAFE_USER_FIELDS)
          .populate("reviewedBy", "firstName lastName email")
          .populate("revokedBy", "firstName lastName email")
          .lean(),
        VerificationApplicationModel.countDocuments(filter),
        VerificationApplicationModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      ]);

      const countMap = counts.reduce((acc, c) => ({ ...acc, [c._id]: c.count }), {});
      return BaseService.sendSuccessResponse({
        message: applications.filter((a) => a.userId),
        counts: {
          pending: countMap.pending || 0,
          approved: countMap.approved || 0,
          rejected: countMap.rejected || 0,
          revoked: countMap.revoked || 0,
        },
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  async setCoachVerification(req, action) {
    try {
      const { userId } = req.params;
      const reason = req.body?.reason;
      const user = await UserModel.findOne({ _id: userId, userType: "coach" });
      if (!user) return BaseService.sendFailedResponse({ error: "Coach not found" }, 404);

      const application = await VerificationApplicationModel.findOne({ userId });
      if (!application) return BaseService.sendFailedResponse({ error: "Coach application does not exist" });

      const now = new Date();
      let title;
      let body;

      switch (action) {
        case "approve":
          application.status = "approved";
          application.reviewedAt = now;
          application.reviewedBy = req.user.id;
          application.revokedAt = undefined;
          application.revokeReason = undefined;
          user.isVerifiedCoach = true;
          title = "Verification approved";
          body = "Congratulations! Your coach verification badge has been approved.";
          break;
        case "reject":
          application.status = "rejected";
          application.reviewedAt = now;
          application.reviewedBy = req.user.id;
          application.rejectReason = reason;
          user.isVerifiedCoach = false;
          title = "Verification update";
          body = reason
            ? `Your coach verification was not approved: ${reason}`
            : "Your coach verification was not approved. Please contact support.";
          break;
        case "revoke":
          if (application.status !== "approved") {
            return BaseService.sendFailedResponse({ error: "Only approved coaches can have their badge revoked" });
          }
          application.status = "revoked";
          application.revokedAt = now;
          application.revokedBy = req.user.id;
          application.revokeReason = reason;
          user.isVerifiedCoach = false;
          title = "Verification badge revoked";
          body = reason
            ? `Your verification badge has been revoked: ${reason}`
            : "Your verification badge has been revoked. Please contact support.";
          break;
        default:
          return BaseService.sendFailedResponse({ error: "Unknown action" });
      }

      await application.save();
      await user.save();
      notifyUser(user._id, { title, body, type: "coach", data: { verificationStatus: application.status } });

      return BaseService.sendSuccessResponse({
        message: `Coach ${action === "approve" ? "approved" : action === "reject" ? "rejected" : "badge revoked"} successfully`,
        data: application,
      });
    } catch (error) {
      console.error("setCoachVerification error:", error);
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /* ------------------------------------------------------------------ */
  /* Forum moderation — #26 / #27                                         */
  /* ------------------------------------------------------------------ */
  async listFlaggedMessages(req) {
    try {
      const { page, limit, skip } = pageParams(req);
      const filter = { isFlagged: true, isDeleted: { $ne: true } };
      const [messages, total] = await Promise.all([
        MessageModel.find(filter)
          .sort({ flaggedAt: -1, updatedAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate("senderId", "firstName lastName email image userType")
          .populate("flaggedBy", "firstName lastName email")
          .lean(),
        MessageModel.countDocuments(filter),
      ]);
      return BaseService.sendSuccessResponse({
        message: messages,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }
}

module.exports = AdminService;
