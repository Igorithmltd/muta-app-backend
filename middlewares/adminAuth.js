const auth = require("./auth");
const UserModel = require("../models/user.model");

const ADMIN_ROLES = { SUPER_ADMIN: "super_admin", ADMIN: "admin" };

/**
 * Resolve the admin role of a user document.
 * Legacy admin accounts created before roles existed have no adminRole and
 * are treated as super_admin so existing access is not broken on deploy.
 * Run `node scripts/create-super-admin.js --migrate-legacy` to set it explicitly.
 */
function resolveAdminRole(user) {
  if (!user || user.userType !== "admin") return null;
  return user.adminRole || ADMIN_ROLES.SUPER_ADMIN;
}

function deny(res, status, error) {
  return res.status(status).json({ success: false, data: { error } });
}

/**
 * Builds an admin middleware.
 * @param {{ superAdminOnly?: boolean }} options
 */
function buildAdminAuth({ superAdminOnly = false } = {}) {
  return function adminMiddleware(req, res, next) {
    auth(req, res, async () => {
      try {
        if (req.user.userType !== "admin") {
          return deny(res, 403, "Access denied. Admins only");
        }

        const admin = await UserModel.findById(req.user.id).select(
          "userType adminRole isAdminActive status"
        );

        if (!admin || admin.userType !== "admin") {
          return deny(res, 403, "Access denied. Admins only");
        }

        if (admin.isAdminActive === false || admin.status === "suspended") {
          return deny(res, 403, "This admin account has been deactivated");
        }

        const role = resolveAdminRole(admin);
        req.user.adminRole = role;
        req.user.isSuperAdmin = role === ADMIN_ROLES.SUPER_ADMIN;

        if (superAdminOnly && !req.user.isSuperAdmin) {
          return deny(
            res,
            403,
            "Access denied. Only a super admin can perform this action"
          );
        }

        return next();
      } catch (error) {
        console.log(error, "the admin auth error");
        return deny(res, 500, "Something went wrong. Please try again later");
      }
    });
  };
}

const adminAuth = buildAdminAuth();

module.exports = adminAuth;
module.exports.superAdminAuth = buildAdminAuth({ superAdminOnly: true });
module.exports.resolveAdminRole = resolveAdminRole;
module.exports.ADMIN_ROLES = ADMIN_ROLES;
