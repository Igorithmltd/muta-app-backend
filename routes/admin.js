/**
 * Admin API — mounted at /api/admin
 *
 * Roles:
 *   super_admin  – everything.
 *   admin        – everything EXCEPT managing admin accounts and modifying
 *                  user accounts (users are read-only for them).
 *
 * Content endpoints that already lived elsewhere (diets, workout plans,
 * products, nuggets, plans, challenges, coach verification approve/reject)
 * keep their paths and are available to both roles via `adminAuth`.
 */
const router = require("express").Router();
const adminAuth = require("../middlewares/adminAuth");
const superAdminAuth = require("../middlewares/superAdminAuth");
const C = require("../controllers/admin.controller");

/**
 * @swagger
 * tags:
 *   - name: Admin
 *     description: Admin platform (super_admin / admin)
 */

/**
 * @swagger
 * /admin/me:
 *   get:
 *     summary: Current admin with role and permission flags (use to show/hide admin UI)
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 */
router.get("/me", adminAuth, C.getMe);

/* ---------------- Admin management (super admin only) ---------------- */
/**
 * @swagger
 * /admin/admins:
 *   get:
 *     summary: List admin accounts (super admin)
 *     tags: [Admin]
 *   post:
 *     summary: Create an admin account (super admin)
 *     tags: [Admin]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, firstName, lastName, adminRole]
 *             properties:
 *               email: { type: string }
 *               password: { type: string, minLength: 8 }
 *               firstName: { type: string }
 *               lastName: { type: string }
 *               phoneNumber: { type: string }
 *               adminRole: { type: string, enum: [super_admin, admin] }
 * /admin/admins/{id}:
 *   put:
 *     summary: Update an admin (role, isAdminActive, names, password) (super admin)
 *     tags: [Admin]
 *   delete:
 *     summary: Delete an admin (super admin)
 *     tags: [Admin]
 */
router.get("/admins", superAdminAuth, C.listAdmins);
router.post("/admins", superAdminAuth, C.createAdmin);
router.put("/admins/:id", superAdminAuth, C.updateAdmin);
router.delete("/admins/:id", superAdminAuth, C.deleteAdmin);

/* ---------------- Users: view = admin, modify = super admin ---------------- */
/**
 * @swagger
 * /admin/users:
 *   get:
 *     summary: List users (query - userType, status, search, verifiedCoach, page, limit)
 *     tags: [Admin]
 * /admin/users/{id}:
 *   get:
 *     summary: User details incl. subscription and coach verification
 *     tags: [Admin]
 *   put:
 *     summary: Edit user profile fields (super admin)
 *     tags: [Admin]
 *   delete:
 *     summary: Permanently delete a user (super admin)
 *     tags: [Admin]
 * /admin/users/{id}/status:
 *   put:
 *     summary: Set user status active|inactive|suspended (super admin)
 *     tags: [Admin]
 */
router.get("/users", adminAuth, C.listUsers);
router.get("/users/:id", adminAuth, C.getUserDetails);
router.put("/users/:id", superAdminAuth, C.updateUser);
router.put("/users/:id/status", superAdminAuth, C.updateUserStatus);
router.delete("/users/:id", superAdminAuth, C.deleteUser);

/* ---------------- Dashboard ---------------- */
/**
 * @swagger
 * /admin/dashboard-stats:
 *   get:
 *     summary: Live, accurate Quick Stats for the admin dashboard
 *     tags: [Admin]
 */
router.get("/dashboard-stats", adminAuth, C.dashboardStats);

/* ---------------- Coaches ---------------- */
/**
 * @swagger
 * /admin/coaches:
 *   get:
 *     summary: Coach verification lists. status = pending (default) | approved | rejected | revoked | all. Response includes counts per status.
 *     tags: [Admin]
 * /admin/coaches/{userId}/approve:
 *   put: { summary: Approve a coach, tags: [Admin] }
 * /admin/coaches/{userId}/reject:
 *   put: { summary: "Reject a coach (body: reason)", tags: [Admin] }
 * /admin/coaches/{userId}/revoke:
 *   put: { summary: "Revoke a verified coach's badge (body: reason)", tags: [Admin] }
 */
router.get("/coaches", adminAuth, C.listCoachApplications);
router.put("/coaches/:userId/approve", adminAuth, C.approveCoach);
router.put("/coaches/:userId/reject", adminAuth, C.rejectCoach);
router.put("/coaches/:userId/revoke", adminAuth, C.revokeCoach);

/* ---------------- Orders ---------------- */
/**
 * @swagger
 * /admin/orders:
 *   get:
 *     summary: "Orders with filters: status, paymentStatus, from, to, fromTime, toTime (HH:mm), customer, search, sort, page, limit. Each order has orderDate / orderTime."
 *     tags: [Admin]
 * /admin/orders/{id}:
 *   get: { summary: Order details, tags: [Admin] }
 * /admin/orders/{id}/status:
 *   put: { summary: "Update order status (body: status = processing|shipped|delivered|cancelled, note)", tags: [Admin] }
 * /admin/order-reviews:
 *   get: { summary: Order ratings and reviews with average, tags: [Admin] }
 */
router.get("/orders", adminAuth, C.listOrders);
router.get("/orders/:id", adminAuth, C.getOrder);
router.put("/orders/:id/status", adminAuth, C.updateOrderStatus);
router.get("/order-reviews", adminAuth, C.orderReviews);

/* ---------------- Forum moderation ---------------- */
/**
 * @swagger
 * /admin/forum/flagged:
 *   get: { summary: Flagged forum messages, tags: [Admin] }
 * /admin/forum/messages/{id}/flag:
 *   put: { summary: "Flag / unflag a message (body: flagged true|false, reason)", tags: [Admin] }
 * /admin/forum/messages/{id}:
 *   delete: { summary: Delete (soft) a forum message, tags: [Admin] }
 */
router.get("/forum/flagged", adminAuth, C.flaggedMessages);
router.put("/forum/messages/:id/flag", adminAuth, C.flagMessage);
router.delete("/forum/messages/:id", adminAuth, C.deleteMessage);

module.exports = router;
