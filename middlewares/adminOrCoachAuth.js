const auth = require("./auth");
const UserModel = require("../models/user.model");
const { resolveAdminRole } = require("./adminAuth");

/**
 * Allows admins (any role) and coaches. Used for workout-plan authoring,
 * which coaches can now do for their own clients.
 */
function adminOrCoachAuth(req, res, next) {
  auth(req, res, async () => {
    try {
      const { userType } = req.user;
      if (userType !== "admin" && userType !== "coach") {
        return res.status(403).json({
          success: false,
          data: { error: "Access denied. Admins and coaches only" },
        });
      }
      if (userType === "admin") {
        const admin = await UserModel.findById(req.user.id).select(
          "userType adminRole isAdminActive"
        );
        if (!admin || admin.isAdminActive === false) {
          return res.status(403).json({
            success: false,
            data: { error: "This admin account has been deactivated" },
          });
        }
        req.user.adminRole = resolveAdminRole(admin);
        req.user.isSuperAdmin = req.user.adminRole === "super_admin";
      }
      return next();
    } catch (error) {
      console.log(error, "adminOrCoachAuth error");
      return res.status(500).json({
        success: false,
        data: { error: "Something went wrong. Please try again later" },
      });
    }
  });
}

module.exports = adminOrCoachAuth;
