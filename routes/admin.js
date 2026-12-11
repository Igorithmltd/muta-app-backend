/**
 * Admin API — mounted at /api/admin
 *
 * Roles:
 *   super_admin  – everything.
 *   admin        – everything EXCEPT managing admin accounts and modifying
 *                  user accounts (users are read-only for them).
 *
 * Content endpoints that already lived elsewhere (diets, workout plans,
 * products, nuggets, plans, challenges, and the legacy /users/coach-verification-*
 * routes) keep their paths and are available to both roles via `adminAuth`.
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
 *     summary: Set a user's account status (super admin)
 *     description: >
 *       active = normal (also set automatically when a user signs in).
 *       inactive = deactivated: the user can't sign in or use the app until set active again.
 *       suspended = blocked: can't sign in, and an open session is refused on the next request.
 *       The user gets an email; the optional reason is included for inactive/suspended.
 *     tags: [Admin]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [active, inactive, suspended] }
 *               reason: { type: string, maxLength: 500 }
 *     responses:
 *       200: { description: Updated user }
 *       400: { description: Invalid status }
 *       404: { description: User not found }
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

/* ---------------- Coaches (accounts) ---------------- */
/**
 * @swagger
 * tags:
 *   - name: Admin - Coaches
 *     description: Coach accounts (listing, profile, verification badge)
 *   - name: Admin - Coach verification
 *     description: Coach verification requests (review queue)
 *
 * components:
 *   schemas:
 *     VerificationStatus:
 *       type: string
 *       enum: [pending, approved, rejected, revoked]
 *     ReasonBody:
 *       type: object
 *       required: [reason]
 *       properties:
 *         reason:
 *           type: string
 *           minLength: 3
 *           maxLength: 500
 *           example: Certificate has expired
 *     VerificationHistoryEntry:
 *       type: object
 *       properties:
 *         action: { type: string, enum: [submitted, resubmitted, approved, rejected, revoked, restored] }
 *         status: { $ref: '#/components/schemas/VerificationStatus' }
 *         by: { type: string, description: User id (populated with name/email on detail routes) }
 *         reason: { type: string }
 *         at: { type: string, format: date-time }
 *     VerificationRequest:
 *       type: object
 *       properties:
 *         _id: { type: string }
 *         userId: { type: object, description: The coach (populated) }
 *         coach: { type: object, description: Same as userId }
 *         status: { $ref: '#/components/schemas/VerificationStatus' }
 *         governmentIssuedId: { type: object, properties: { imageUrl: { type: string }, publicId: { type: string } } }
 *         coachCertificate: { type: object, properties: { imageUrl: { type: string }, publicId: { type: string } } }
 *         submittedAt: { type: string, format: date-time }
 *         submissionCount: { type: integer, example: 1 }
 *         reviewedAt: { type: string, format: date-time }
 *         reviewedBy: { type: object }
 *         rejectReason: { type: string }
 *         revokedAt: { type: string, format: date-time }
 *         revokedBy: { type: object }
 *         revokeReason: { type: string }
 *         history:
 *           type: array
 *           items: { $ref: '#/components/schemas/VerificationHistoryEntry' }
 *     AdminCoach:
 *       type: object
 *       properties:
 *         _id: { type: string }
 *         firstName: { type: string }
 *         lastName: { type: string }
 *         email: { type: string }
 *         phoneNumber: { type: string }
 *         specialty: { type: array, items: { type: string } }
 *         yearsOfExperience: { type: number }
 *         status: { type: string, enum: [active, inactive, suspended] }
 *         isVerifiedCoach: { type: boolean, description: true only when the request is approved and the badge is on }
 *         verificationStatus: { type: string, enum: [not_submitted, pending, approved, rejected, revoked] }
 *         verification: { type: object, description: Latest request summary (status, dates, reasons) }
 *         activeClients: { type: integer }
 *     Pagination:
 *       type: object
 *       properties:
 *         page: { type: integer }
 *         limit: { type: integer }
 *         total: { type: integer }
 *         pages: { type: integer }
 *
 * /admin/coaches:
 *   get:
 *     summary: List coach accounts
 *     description: >
 *       All coaches (verified or not) with their verification status and number of active clients.
 *       For the review queue use /admin/coach-verifications instead. Both admin roles.
 *     tags: [Admin - Coaches]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: search, schema: { type: string }, description: Name, email or phone }
 *       - in: query
 *         name: verification
 *         schema: { type: string, enum: [all, verified, unverified, pending, approved, rejected, revoked, not_submitted], default: all }
 *       - { in: query, name: specialty, schema: { type: string } }
 *       - { in: query, name: status, schema: { type: string, enum: [active, inactive, suspended] } }
 *       - { in: query, name: sort, schema: { type: string, enum: [newest, oldest, name, clients], default: newest } }
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 20, maximum: 100 } }
 *     responses:
 *       200:
 *         description: Coaches
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     message: { type: array, items: { $ref: '#/components/schemas/AdminCoach' } }
 *                     counts:
 *                       type: object
 *                       properties:
 *                         total: { type: integer }
 *                         verified: { type: integer }
 *                         unverified: { type: integer }
 *                         pendingRequests: { type: integer }
 *                         rejected: { type: integer }
 *                         revoked: { type: integer }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       400: { description: Invalid filter }
 *       401: { description: Not an admin }
 *
 * /admin/coaches/{coachId}:
 *   get:
 *     summary: Coach profile
 *     description: Profile, latest verification request with full history, stats and active clients (max 50).
 *     tags: [Admin - Coaches]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: coachId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Coach
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       allOf:
 *                         - $ref: '#/components/schemas/AdminCoach'
 *                         - type: object
 *                           properties:
 *                             verification: { $ref: '#/components/schemas/VerificationRequest' }
 *                             stats:
 *                               type: object
 *                               properties:
 *                                 activeClients: { type: integer }
 *                                 workoutPlansCreated: { type: integer }
 *                             clients: { type: array, items: { type: object } }
 *       400: { description: Invalid id }
 *       404: { description: Coach not found }
 *
 * /admin/coaches/{coachId}/revoke-badge:
 *   put:
 *     summary: Revoke a verified coach's badge
 *     description: >
 *       Only for coaches whose verification is approved. A reason is required and is sent to the coach
 *       (in-app, push and email). The coach drops out of the app's verified-coach list immediately and
 *       can apply again later.
 *     tags: [Admin - Coaches]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: coachId, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReasonBody' }
 *     responses:
 *       200: { description: Badge revoked; returns the updated request }
 *       400: { description: Missing reason / invalid id }
 *       404: { description: Coach not found or never applied }
 *       409: { description: Coach is not currently verified }
 *
 * /admin/coaches/{coachId}/restore-badge:
 *   put:
 *     summary: Restore a revoked badge
 *     description: Only for revoked coaches. Reason optional.
 *     tags: [Admin - Coaches]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: coachId, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               reason: { type: string }
 *     responses:
 *       200: { description: Badge restored }
 *       404: { description: Coach not found or never applied }
 *       409: { description: Badge is not revoked }
 */
router.get("/coaches", adminAuth, C.listCoaches);
router.get("/coaches/:coachId", adminAuth, C.getCoach);
router.put("/coaches/:coachId/revoke-badge", adminAuth, C.revokeCoachBadge);
router.put("/coaches/:coachId/restore-badge", adminAuth, C.restoreCoachBadge);

/* ---------------- Coach verification requests ---------------- */
/**
 * @swagger
 * /admin/coach-verifications:
 *   get:
 *     summary: Coach verification requests
 *     description: >
 *       The review queue (latest request per coach). Pending requests are oldest first; the other statuses newest first.
 *       Response includes counts per status for the tabs.
 *     tags: [Admin - Coach verification]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [pending, approved, rejected, revoked, all], default: pending }
 *       - { in: query, name: search, schema: { type: string }, description: Coach name, email or phone }
 *       - { in: query, name: page, schema: { type: integer, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, default: 20, maximum: 100 } }
 *     responses:
 *       200:
 *         description: Requests
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     message: { type: array, items: { $ref: '#/components/schemas/VerificationRequest' } }
 *                     counts:
 *                       type: object
 *                       properties:
 *                         pending: { type: integer }
 *                         approved: { type: integer }
 *                         rejected: { type: integer }
 *                         revoked: { type: integer }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       400: { description: Invalid status }
 *
 * /admin/coach-verifications/{id}:
 *   get:
 *     summary: One verification request (documents + history)
 *     tags: [Admin - Coach verification]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string }, description: Verification request id }
 *     responses:
 *       200:
 *         description: Request
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     message: { $ref: '#/components/schemas/VerificationRequest' }
 *       404: { description: Not found }
 *
 * /admin/coach-verifications/{id}/approve:
 *   put:
 *     summary: Approve a pending or rejected request
 *     description: Sets the coach's badge on and notifies them (in-app, push, email). Works on pending and rejected requests.
 *     tags: [Admin - Coach verification]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Approved; returns the updated request }
 *       404: { description: Request or coach not found }
 *       409: { description: Already approved (e.g. by another admin), or revoked — use restore-badge }
 *
 * /admin/coach-verifications/{id}/reject:
 *   put:
 *     summary: Reject a pending request
 *     description: A reason is required and is sent to the coach. The coach can upload new documents and apply again.
 *     tags: [Admin - Coach verification]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReasonBody' }
 *     responses:
 *       200: { description: Rejected }
 *       400: { description: Missing reason }
 *       404: { description: Request or coach not found }
 *       409: { description: Request is not pending }
 */
router.get("/coach-verifications", adminAuth, C.listVerificationRequests);
router.get("/coach-verifications/:id", adminAuth, C.getVerificationRequest);
router.put("/coach-verifications/:id/approve", adminAuth, C.approveVerificationRequest);
router.put("/coach-verifications/:id/reject", adminAuth, C.rejectVerificationRequest);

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
