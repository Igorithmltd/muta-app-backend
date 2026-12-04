const UserController = require("../controllers/user.controller");
const adminAuth = require("../middlewares/adminAuth");
const auth = require("../middlewares/auth");
const coachAuth = require("../middlewares/coachAuth");
const {
  ROUTE_GET_ACCOUNT,
  ROUTE_PROFILE_IMAGE_UPLOAD,
  ROUTE_COMPLETE_ONBOARDING,
  ROUTE_DAILY_NUGGET,
  ROUTE_LIKE_AND_UNLIKE_NUGGET,
  ROUTE_INCREASE_NUGGET_SHARE_COUNT,
  ROUTE_INCREASE_NUGGET_DOWNLOAD_COUNT,
  ROUTE_UPDATE_NUGGET,
  ROUTE_CREATE_NUGGET,
  ROUTE_UPGRADE_PLAN,
  ROUTE_DASHBOARD_STAT,
  ROUTE_LOG_WEIGHT,
  ROUTE_COACH_VERIFICATION_APPLY,
  ROUTE_COACH_VERIFICATIONS,
  ROUTE_COACH_VERIFICATION_REJECT,
  ROUTE_COACH_VERIFICATION_APPROVE,
  ROUTE_LOG_HEIGHT,
  ROUTE_CHANGE_PASSWORD,
  ROUTE_GET_COACHES_BY_SPECIALTY,
  ROUTE_CREATE_PLAN,
  ROUTE_GET_ALL_PLANS,
  ROUTE_GET_PLAN,
  ROUTE_UPDATE_PLAN,
  ROUTE_DELETE_PLAN,
  ROUTE_SUBSCRIBE_PLAN,
  ROUTE_REDEEM_PLAN,
  ROUTE_LOG_SLEEP,
  ROUTE_GET_SLEEP_LOGS,
  ROUTE_LOG_WATER,
  ROUTE_GET_WATER_LOGS,
  ROUTE_GET_NOTIFICATIONS,
  ROUTE_BROADCAST_NOTIFICATION,
  ROUTE_GET_SUBSCRIPTION_STATUS,
  ROUTE_UPDATE_DEVICE_TOKEN,
  ROUTE_MARK_NOTIFICATION_AS_READ,
  ROUTE_DELETE_NOTIFICATIONS,
  ROUTE_GET_WEIGHT_IMPROVEMENT_TIPS,
  ROUTE_GET_USER_WEIGHT_LOSS,
  ROUTE_MARK_ALL_NOTIFICATIONS_AS_READ,
  ROUTE_GET_VERIFIED_COACHES,
  ROUTE_UPDATE_USER,
  ROUTE_CANCEL_PLAN,
  ROUTE_VERIFY_PHONE_NUMBER,
  ROUTE_UPDATE_PHONE_NUMBER,
  ROUTE_COACH_DASHBOARD,
  ROUTE_GET_UNREAD_NOTIFICATIONS_COUNT,
  ROUTE_DELETE_USER,
  ROUTE_CUSTOMER_SUPPORT,
  ROUTE_POST_COACH_GUIDANCE,
  ROUTE_CONTACT_US_ACTION,
  ROUTE_UPDATE_COACH_GUIDANCE,
  ROUTE_UPDATE_COACH_GUIDANCE_AS_SEEN,
  ROUTE_UPDATE_COACH_GUIDANCE_AS_DONE,
  ROUTE_SET_ACTIVITY_REMINDER,
  ROUTE_GET_USER_COACH_GUIDANCE,
  ROUTE_WEIGHT_ANALYSIS,
  ROUTE_BMI_ANALYSIS,
  ROUTE_GET_COACH_SUBSCRIBED_USERS,
  ROUTE_GET_CLIENT_GROWTH_STATS,
  ROUTE_GET_COACH_PERFORMANCE_GRAPH,
  ROUTE_DELETE_ALL_NOTIFICATIONS,
  ROUTE_MY_COUPONS,
  ROUTE_COUPON_BALANCE,
  ROUTE_GET_SUBSCRIPTION_STATS
} = require("../util/page-route");

const F = require("../controllers/feature.controller");
const {
  ROUTE_UPDATE_SPECIALTIES,
  ROUTE_GET_INACTIVE_CLIENTS,
  ROUTE_MY_COACHES,
  ROUTE_ADD_COACH,
  ROUTE_REMOVE_COACH,
  ROUTE_GIFT_OVERVIEW,
  ROUTE_QUICK_STATS,
  ROUTE_LOG_STEPS,
  ROUTE_GET_STEPS,
} = require("../util/page-route");

const router = require("express").Router();

/**
 * @swagger
 * /users/get-account:
 *   get:
 *     summary: Get user details
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: The user details object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 _id:
 *                   type: string
 *                   description: Unique identifier for the user
 *                   example: 609e129e8bfa8b2f4c8d4567
 *                 fullname:
 *                   type: string
 *                   description: Full name of the user
 *                   example: John Doe
 *                 email:
 *                   type: string
 *                   format: email
 *                   description: User's email address
 *                   example: johndoe@example.com
 *                 phone_number:
 *                   type: string
 *                   description: User's phone number
 *                   example: 08151128383
 *                 isVerified:
 *                   type: boolean
 *                   description: Whether the user has verified their email or not
 *                   example: true
 *                 referralCode:
 *                   type: string
 *                   description: Unique referral code for the user
 *                   example: user123
 *                 createdAt:
 *                   type: string
 *                   format: date-time
 *                   description: Account creation date
 *                   example: 2025-05-08T18:45:33.160Z
 *                 updatedAt:
 *                   type: string
 *                   format: date-time
 *                   description: Last profile update
 *                   example: 2025-05-09T09:30:10.000Z
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_ACCOUNT, [auth], (req, res) => {
  const userController = new UserController();
  return userController.getUser(req, res);
});
/**
 * @swagger
 * /users/profile-image-upload:
 *   put:
 *     summary: Upload or update user's image
 *     tags:
 *       - Users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - image
 *             properties:
 *               image:
 *                 type: object
 *                 required:
 *                   - imageUrl
 *                   - publicId
 *                 properties:
 *                   imageUrl:
 *                     type: string
 *                     format: uri
 *                     description: URL of the uploaded image
 *                     example: "https://res.cloudinary.com/demo/image/upload/sample.jpg"
 *                   publicId:
 *                     type: string
 *                     description: Public ID of the image in the storage service
 *                     example: "sample"
 *     responses:
 *       200:
 *         description: User image updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: User image updated successfully
 *       400:
 *         description: Bad request, missing or invalid image object
 *       500:
 *         description: Server error
 */
router.put(ROUTE_PROFILE_IMAGE_UPLOAD, [auth], (req, res) => {
  const userController = new UserController();
  return userController.profileImageUpload(req, res);
});

/**
 * @swagger
 * /users/complete-onboarding:
 *   put:
 *     summary: Update onboarding information
 *     tags:
 *       - Users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - age
 *               - gender
 *               - firstName
 *             properties:
 *               age:
 *                 type: integer
 *                 description: Age of the user
 *                 example: 28
 *               gender:
 *                 type: string
 *                 enum: [male, female, other]
 *                 description: Gender of the user
 *                 example: female
 *               firstName:
 *                 type: string
 *                 description: First name of the user
 *                 example: Sarah
 *               focusArea:
 *                 type: array
 *                 description: Optional list of fitness focus areas
 *                 items:
 *                   type: string
 *                 example: ["weight loss", "muscle gain"]
 *               specialty:
 *                 type: array
 *                 description: Optional list of specialty areas (for coaches)
 *                 items:
 *                   type: string
 *                 example: ["weight loss", "muscle gain"]
 *               fitnessLevel:
 *                 type: string
 *                 enum: [beginner, intermediate, advanced]
 *                 description: Optional fitness level
 *                 example: intermediate
 *               weight:
 *                 type: object
 *                 description: Optional weight of the user
 *                 properties:
 *                   value:
 *                     type: number
 *                     example: 72.5
 *                   unit:
 *                     type: string
 *                     enum: [kg, lbs]
 *                     example: kg
 *               height:
 *                 type: object
 *                 description: Optional height of the user
 *                 properties:
 *                   value:
 *                     type: number
 *                     example: 72
 *                   unit:
 *                     type: string
 *                     enum: [cm, ft]
 *                     example: cm
 *               location:
 *                 type: string
 *                 description: Optional location of the user
 *                 example: "Awka, NG"
 *               yearsOfExperience:
 *                 type: integer
 *                 description: Optional years of experience (for coaches)
 *                 example: 5
 *     responses:
 *       200:
 *         description: Onboarding data updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Onboarding data updated successfully
 *       400:
 *         description: Bad request, such as missing or invalid fields
 *       500:
 *         description: Server error
 */
router.put(ROUTE_COMPLETE_ONBOARDING, [auth], (req, res) => {
  const userController = new UserController();
  return userController.completeOnboarding(req, res);
});

/**
 * @swagger
 * /users/update-user:
 *   put:
 *     summary: Update user profile information
 *     tags:
 *       - Users
 *     description: Allows an authenticated user to update their profile details such as name, gender, age, fitness level, location, etc.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 description: First name of the user
 *                 example: Sarah
 *               lastName:
 *                 type: string
 *                 description: Last name of the user
 *                 example: James
 *               gender:
 *                 type: string
 *                 enum: [male, female, other]
 *                 description: Gender of the user
 *                 example: female
 *               age:
 *                 type: integer
 *                 description: Age of the user
 *                 example: 28
 *               focusArea:
 *                 type: array
 *                 description: Optional list of fitness focus areas
 *                 items:
 *                   type: string
 *                 example: ["weight loss", "muscle gain"]
 *               specialty:
 *                 type: array
 *                 description: Optional list of specialty areas (for coaches)
 *                 items:
 *                   type: string
 *                 example: ["yoga", "HIIT"]
 *               fitnessLevel:
 *                 type: string
 *                 enum: [beginner, intermediate, advanced]
 *                 description: Optional fitness level
 *                 example: intermediate
 *               weight:
 *                 type: object
 *                 description: Optional weight of the user
 *                 properties:
 *                   value:
 *                     type: number
 *                     example: 72.5
 *                   unit:
 *                     type: string
 *                     enum: [kg, lbs]
 *                     example: kg
 *               height:
 *                 type: object
 *                 description: Optional height of the user
 *                 properties:
 *                   value:
 *                     type: number
 *                     example: 180
 *                   unit:
 *                     type: string
 *                     enum: [cm, ft]
 *                     example: cm
 *               location:
 *                 type: string
 *                 description: Optional location of the user
 *                 example: "Awka, NG"
 *               yearsOfExperience:
 *                 type: integer
 *                 description: Optional years of experience (for coaches)
 *                 example: 5
 *     responses:
 *       200:
 *         description: User profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: User profile updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         description: Bad request, such as missing or invalid fields
 *       401:
 *         description: Unauthorized, user not authenticated
 *       500:
 *         description: Server error
 */
router.put(ROUTE_UPDATE_USER, [auth], (req, res) => {
  const userController = new UserController();
  return userController.updateUserProfile(req, res);
});
/**
 * @swagger
 * /users/daily-nugget:
 *   get:
 *     summary: Get daily fitness nugget
 *     description: Returns a motivational fitness nugget for the day along with user interaction status.
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: Daily nugget retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: object
 *                       properties:
 *                         nugget:
 *                           type: object
 *                           properties:
 *                             _id:
 *                               type: string
 *                               example: "686265149ba9c6ad79f60bfe"
 *                             title:
 *                               type: string
 *                               example: "Wake up. Work out. Win."
 *                             shares:
 *                               type: integer
 *                               example: 0
 *                             likes:
 *                               type: integer
 *                               example: 1
 *                             downloads:
 *                               type: integer
 *                               example: 0
 *                             createdAt:
 *                               type: string
 *                               format: date-time
 *                               example: "2025-06-30T10:21:08.980Z"
 *                             updatedAt:
 *                               type: string
 *                               format: date-time
 *                               example: "2025-07-02T14:22:00.606Z"
 *                             __v:
 *                               type: integer
 *                               example: 1
 *                             likedBy:
 *                               type: array
 *                               items:
 *                                 type: string
 *                               example: ["685ec3c9b4a4947cd49fc6c9"]
 *                         hasLiked:
 *                           type: boolean
 *                           example: true
 *       400:
 *         description: Bad request, such as missing or invalid fields
 *       500:
 *         description: Server error
 */
router.get(ROUTE_DAILY_NUGGET, auth, (req, res) => {
  const userController = new UserController();
  return userController.getDailyNugget(req, res);
});

/**
 * @swagger
 * /like-unlike-nugget/{id}:
 *   put:
 *     summary: Like or unlike a nugget
 *     description: Toggles the like status for the current user on a specific nugget.
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID of the nugget to like or unlike
 *         schema:
 *           type: string
 *           example: 686265149ba9c6ad79f60bfe
 *     responses:
 *       200:
 *         description: Like status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Nugget liked successfully
 *       400:
 *         description: Bad request, such as invalid nugget ID
 *       404:
 *         description: Nugget not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_LIKE_AND_UNLIKE_NUGGET + "/:id", auth, (req, res) => {
  const userController = new UserController();
  return userController.likeUnLikeNugget(req, res);
});
/**
 * @swagger
 * /update-nugget/{id}:
 *   put:
 *     summary: Update a nugget
 *     description: Update a nugget title.
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID of nugget to update
 *         schema:
 *           type: string
 *           example: 686265149ba9c6ad79f60bfe
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 description: Title of the nugget
 *                 example: The size of a mango can never be determined by its oesophagus. Be wise.
 *     responses:
 *       200:
 *         description: nugget updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Nugget updated successfully
 *       400:
 *         description: Bad request, such as invalid nugget ID
 *       404:
 *         description: Nugget not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_UPDATE_NUGGET + "/:id", adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.editNugget(req, res);
});
/**
 * @swagger
 * /users/create-nugget:
 *   post:
 *     summary: Create a new nugget
 *     tags:
 *       - Users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 description: Title of the nugget
 *                 example: The bigger, the better. Keep going
 *     responses:
 *       201:
 *         description: Nugget created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Nugget created successfully
 *       400:
 *         description: Bad request, such as missing or invalid fields
 *       500:
 *         description: Server error
 */
router.post(ROUTE_CREATE_NUGGET, adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.createNugget(req, res);
});

/**
 * @swagger
 * /users/increase-nugget-download-count/{id}:
 *   put:
 *     summary: download a nugget
 *     description: records the download status for the current user on a specific nugget.
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID of the nugget to download
 *         schema:
 *           type: string
 *           example: 686265149ba9c6ad79f60bfe
 *     responses:
 *       200:
 *         description: download count updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Nugget downloaded successfully
 *       400:
 *         description: Bad request, such as invalid nugget ID
 *       404:
 *         description: Nugget not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_INCREASE_NUGGET_DOWNLOAD_COUNT + "/:id", auth, (req, res) => {
  const userController = new UserController();
  return userController.increaseNuggetDownloadCount(req, res);
});

/**
 * @swagger
 * /users/increase-nugget-share-count/{id}:
 *   put:
 *     summary: share a nugget
 *     description: records the share status for the current user on a specific nugget.
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID of the nugget to share
 *         schema:
 *           type: string
 *           example: 686265149ba9c6ad79f60bfe
 *     responses:
 *       200:
 *         description: share count updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Nugget shared successfully
 *       400:
 *         description: Bad request, such as invalid nugget ID
 *       404:
 *         description: Nugget not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_INCREASE_NUGGET_SHARE_COUNT + "/:id", auth, (req, res) => {
  const userController = new UserController();
  return userController.increaseNuggetShareCount(req, res);
});

/**
 * @swagger
 * /users/upgrade-plan:
 *   put:
 *     summary: upgrade plan
 *     description: upgrade plan.
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: subscription plan upgraded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Plan upgraded successfully
 *       400:
 *         description: Bad request, such as invalid nugget ID
 *       404:
 *         description: Nugget not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_UPGRADE_PLAN, auth, (req, res) => {
  const userController = new UserController();
  return userController.increaseNuggetShareCount(req, res);
});

/**
 * @swagger
 * /users/dashboard-stat:
 *   get:
 *     summary: Get dashboard statistics
 *     description: Returns dashboard statistics.
 *     tags:
 *       - Admin
 *     responses:
 *       200:
 *         description: Dashboard statistics successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: object
 *                       properties:
 *                         totalUsers:
 *                           type: number
 *                           example: 234
 *                         totalDietPlans:
 *                           type: number
 *                           example: 24
 *                         totalWorkoutPlans:
 *                           type: number
 *                           example: 34
 *                         totalVerifiedCoaches:
 *                           type: number
 *                           example: 54
 *       400:
 *         description: Bad request, such as missing or invalid fields
 *       500:
 *         description: Server error
 */
router.get(ROUTE_DASHBOARD_STAT, adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.adminDashboardStat(req, res);
});

/**
 * @swagger
 * /users/get-user-weight-loss:
 *   get:
 *     summary:  track weight loss
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         required: false
 *         schema:
 *           type: string
 *         description: user id
 *     responses:
 *       200:
 *         description: Weight updated successfully, returns total weight loss
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: number
 *                   example: 5.3
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_GET_USER_WEIGHT_LOSS, auth, (req, res) => {
  const userController = new UserController();
  return userController.getUserWeightLoss(req, res);
});

/**
 * @swagger
 * /users/log-weight:
 *   post:
 *     summary: Log or update the user's weight
 *     description: Allows a logged-in user to record or update their current body weight.
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - value
 *             properties:
 *               value:
 *                 type: string
 *                 example: "72.5"
 *                 description: The weight value
 *               unit:
 *                 type: string
 *                 enum: [kg, lbs]
 *                 default: kg
 *                 example: kg
 *                 description: The unit of the weight
 *     responses:
 *       200:
 *         description: Weight updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Weight updated successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     value:
 *                       type: number
 *                       example: 72.5
 *                     unit:
 *                       type: string
 *                       example: kg
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-07-21T10:30:00.123Z
 *       400:
 *         description: Bad request – validation failed
 *       401:
 *         description: Unauthorized – missing or invalid token
 *       500:
 *         description: Server error
 */
router.post(ROUTE_LOG_WEIGHT, auth, (req, res) => {
  const userController = new UserController();
  return userController.logUserWeight(req, res);
});

/**
 * @swagger
 * /users/log-height:
 *   post:
 *     summary: Log or update the user's height
 *     description: Allows a logged-in user to record or update their current body height.
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - value
 *             properties:
 *               value:
 *                 type: string
 *                 example: "181"
 *                 description: The height value
 *               unit:
 *                 type: string
 *                 enum: [cm, ft]
 *                 default: cm
 *                 example: cm
 *                 description: The unit of the height
 *     responses:
 *       200:
 *         description: Height updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Height updated successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     value:
 *                       type: number
 *                       example: 181
 *                     unit:
 *                       type: string
 *                       example: cm
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-07-21T10:30:00.123Z
 *       400:
 *         description: Bad request – validation failed
 *       401:
 *         description: Unauthorized – missing or invalid token
 *       500:
 *         description: Server error
 */
router.post(ROUTE_LOG_HEIGHT, auth, (req, res) => {
  const userController = new UserController();
  return userController.logUserHeight(req, res);
});

/**
 * @swagger
 * /users/coach-verification-apply:
 *   post:
 *     summary: Submit coach verification application
 *     description: Allows a coach to apply for verification with required credentials.
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - governmentIssuedId
 *               - coachCertificate
 *             properties:
 *               governmentIssuedId:
 *                 type: object
 *                 properties:
 *                   imageUrl:
 *                     type: string
 *                     example: https://example.com/id.jpg
 *                   publicId:
 *                     type: string
 *                     example: gov_id_123
 *               coachCertificate:
 *                 type: object
 *                 properties:
 *                   imageUrl:
 *                     type: string
 *                     example: https://example.com/cert.jpg
 *                   publicId:
 *                     type: string
 *                     example: cert_456
 *     responses:
 *       200:
 *         description: Application submitted successfully
 *       400:
 *         description: Bad request – missing or invalid fields
 *       500:
 *         description: Server error
 */
router.post(ROUTE_COACH_VERIFICATION_APPLY, auth, (req, res) => {
  const userController = new UserController();
  return userController.applyCoachVerificationBadge(req, res);
});

/**
 * @swagger
 * /users/coach-verifications:
 *   get:
 *     summary: Get coach verification applications
 *     description: Fetch all coach applications filtered by status (pending, approved, rejected).
 *     tags:
 *       - Admin
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         required: false
 *         schema:
 *           type: string
 *           enum: [pending, approved, rejected]
 *         description: Filter applications by verification status
 *     responses:
 *       200:
 *         description: List of coach applications
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         example: "682d9eeae409bc720a7684ec"
 *                       email:
 *                         type: string
 *                         example: "chiemelapromise30@gmail.com"
 *                       username:
 *                         type: string
 *                         example: "chinedujeremiah2002"
 *                       firstName:
 *                         type: string
 *                         example: "Promise"
 *                       lastName:
 *                         type: string
 *                         example: "Jeremiah"
 *                       phoneNumber:
 *                         type: string
 *                         example: ""
 *                       googleId:
 *                         type: string
 *                         example: "102285321489484478003"
 *                       userType:
 *                         type: string
 *                         example: "user"
 *                       status:
 *                         type: string
 *                         example: "inactive"
 *                       isRegistrationComplete:
 *                         type: boolean
 *                         example: true
 *                       isVerified:
 *                         type: boolean
 *                         example: true
 *                       servicePlatform:
 *                         type: string
 *                         example: "local"
 *                       age:
 *                         type: integer
 *                         example: 28
 *                       gender:
 *                         type: string
 *                         example: "male"
 *                       location:
 *                         type: string
 *                         example: "promise"
 *                       dailyStreak:
 *                         type: integer
 *                         example: 0
 *                       weeklyStreak:
 *                         type: integer
 *                         example: 0
 *                       lastDailyStreakDate:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-07-08T21:14:28.119Z"
 *                       favorites:
 *                         type: array
 *                         items:
 *                           type: string
 *                       weight:
 *                         type: object
 *                         properties:
 *                           value:
 *                             type: string
 *                             example: "102"
 *                           unit:
 *                             type: string
 *                             example: "kg"
 *                       height:
 *                         type: object
 *                         properties:
 *                           unit:
 *                             type: string
 *                             example: "ft"
 *                       coachVerification:
 *                         type: object
 *                         properties:
 *                           status:
 *                             type: string
 *                             example: "pending"
 *                       image:
 *                         type: object
 *                         properties:
 *                           imageUrl:
 *                             type: string
 *                             example: "https://static.vecteezy.com/system/resources/previews/005/544/718/non_2x/profile-icon-design-free-vector.jpg"
 *                           publicId:
 *                             type: string
 *                             example: ""
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-05-21T09:37:46.773Z"
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         example: "2025-06-07T10:17:16.153Z"
 *                       otp:
 *                         type: string
 *                         example: ""
 *                       otpExpiresAt:
 *                         type: string
 *                         nullable: true
 *                         example: null
 *                       __v:
 *                         type: integer
 *                         example: 0
 *       500:
 *         description: Server error
 */
router.get(ROUTE_COACH_VERIFICATIONS, adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.getCoachApplications(req, res);
});

/**
 * @swagger
 * /users/coach-verification-reject/{userId}:
 *   put:
 *     summary: Reject a coach verification application
 *     description: Admin rejects a coach's application for verification.
 *     tags:
 *       - Admin
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the user (coach)
 *     responses:
 *       200:
 *         description: Application rejected successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Coach application rejected successfully
 *       404:
 *         description: User or application not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_COACH_VERIFICATION_REJECT+"/:userId", adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.rejectCoach(req, res);
});

/**
 * @swagger
 * /users/coach-verification-approve/{userId}:
 *   put:
 *     summary: Approve a coach verification application
 *     description: Admin approves a coach's application for verification.
 *     tags:
 *       - Admin
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the user (coach)
 *     responses:
 *       200:
 *         description: Application approved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Coach application approved successfully
 *       404:
 *         description: User or application not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_COACH_VERIFICATION_APPROVE+"/:userId", adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.approveCoach(req, res);
});

/**
 * @swagger
 * /users/change-password:
 *   put:
 *     summary: Change user password
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - oldPassword
 *               - newPassword
 *               - confirmPassword
 *             properties:
 *               oldPassword:
 *                 type: string
 *                 example: currentPassword123
 *               newPassword:
 *                 type: string
 *                 example: newSecurePassword456
 *     responses:
 *       200:
 *         description: Password changed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Password changed successfully.
 *       400:
 *         description: Bad request (e.g. incorrect old password, mismatch, or missing fields)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Old password is incorrect.
 *       401:
 *         description: Unauthorized (missing or invalid token)
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.put(ROUTE_CHANGE_PASSWORD, auth, (req, res) => {
  const userController = new UserController();
  return userController.changePassword(req, res);
});

/**
 * @swagger
 * /users/get-coaches-by-specialty:
 *   get:
 *     summary: Get list of coaches filtered by specialties
 *     tags:
 *       - Users
 *     parameters:
 *       - in: query
 *         name: specialty
 *         schema:
 *           type: array
 *           items:
 *             type: string
 *         description: |
 *           One or more specialties to filter coaches by.
 *           Use multiple `specialty` parameters to specify multiple specialties.
 *           Example: ?specialty=yoga&specialty=cardio
 *         required: false
 *         style: form
 *         explode: true
 *     responses:
 *       200:
 *         description: List of matching coaches
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                     example: 60d21b4667d0d8992e610c85
 *                   firstName:
 *                     type: string
 *                     example: Jane
 *                   lastName:
 *                     type: string
 *                     example: Doe
 *                   specialty:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["yoga", "meditation"]
 *                   userType:
 *                     type: string
 *                     example: coach
 *                   image:
 *                     type: object
 *                     properties:
 *                       imageUrl:
 *                         type: string
 *                         example: https://example.com/jane.jpg
 *                       publicId:
 *                         type: string
 *                         example: abc123
 *       400:
 *         description: Invalid query parameters
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_GET_COACHES_BY_SPECIALTY, auth, (req, res) => {
  const userController = new UserController();
  return userController.getCoachBySpecialty(req, res);
});

/**
 * @swagger
 * /users/get-verified-coaches:
 *   get:
 *     summary: Get list of coaches
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: List of matching coaches
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                     example: 60d21b4667d0d8992e610c85
 *                   firstName:
 *                     type: string
 *                     example: Jane
 *                   lastName:
 *                     type: string
 *                     example: Doe
 *                   specialty:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["yoga", "meditation"]
 *                   userType:
 *                     type: string
 *                     example: coach
 *                   image:
 *                     type: object
 *                     properties:
 *                       imageUrl:
 *                         type: string
 *                         example: https://example.com/jane.jpg
 *                       publicId:
 *                         type: string
 *                         example: abc123
 *       400:
 *         description: Invalid query parameters
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_GET_VERIFIED_COACHES, auth, (req, res) => {
  const userController = new UserController();
  return userController.getAllVerfiedCoach(req, res);
});

/**
 * @swagger
 * /users/subscribe-plan:
 *   post:
 *     summary: Subscribe to a plan or gift a subscription
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - planId
 *               - categoryDuration
 *               - paystackPlanCode
 *             properties:
 *               planId:
 *                 type: string
 *                 description: ID of the subscription plan
 *                 example: 64f4c3a2d9f4e89b2c3a4b5c
 *               categoryDuration:
 *                 type: string
 *                 description: Duration category of the plan to subscribe to
 *                 enum: [monthly, yearly]
 *                 example: monthly
 *               paystackPlanCode:
 *                 type: string
 *                 description: Paystack subscription plan code
 *                 example: PLN_6zfouuzmqmts3gg
 *               isGift:
 *                 type: boolean
 *                 description: Whether the plan is being gifted (optional)
 *                 example: false
 *               recipientEmail:
 *                 type: string
 *                 description: Email of the gift recipient (required if isGift is true)
 *                 example: recipient@example.com
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *                 description: Expiration date of the gift coupon (optional)
 *                 example: 2025-12-31T23:59:59Z
 *     responses:
 *       200:
 *         description: Subscription created successfully or existing subscription returned
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Subscription created
 *                 subscription:
 *                   type: object
 *                   description: Details of the subscription
 *                   properties:
 *                     id:
 *                       type: string
 *                     user:
 *                       type: string
 *                     planId:
 *                       type: string
 *                     categoryId:
 *                       type: string
 *                     reference:
 *                       type: string
 *                     status:
 *                       type: string
 *                     startDate:
 *                       type: string
 *                       format: date-time
 *                     expiryDate:
 *                       type: string
 *                       format: date-time
 *                     paystackSubscriptionId:
 *                       type: string
 *       400:
 *         description: Validation error or bad request
 *       404:
 *         description: User or Plan not found
 *       500:
 *         description: Internal server error
 */
router.post(ROUTE_SUBSCRIBE_PLAN, auth, (req, res) => {
  const userController = new UserController();
  return userController.subscribePlan(req, res);
});

/**
 * @swagger
 * /users/redeem-plan:
 *   post:
 *     summary: Redeem a gifted subscription using a coupon code
 *     tags: [Plans]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - couponCode
 *             properties:
 *               couponCode:
 *                 type: string
 *                 description: The coupon code to redeem
 *               coachId:
 *                 type: string
 *                 description: The coach id of the chosen coach
 *     responses:
 *       200:
 *         description: Subscription redeemed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Subscription redeemed successfully
 *       400:
 *         description: Invalid or missing coupon code
 *       403:
 *         description: Coupon not valid for this user or already used
 *       404:
 *         description: Coupon or plan not found
 *       500:
 *         description: Server error
 */
router.post(ROUTE_REDEEM_PLAN, auth, (req, res) => {
  const userController = new UserController();
  return userController.redeemCoupon(req, res);
});

/**
 * @swagger
 * /users/create-plan:
 *   post:
 *     summary: Create a new subscription plan
 *     tags: [Plans]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - description
 *               - categories
 *             properties:
 *               name:
 *                 type: string
 *                 description: The name of the plan
 *                 example: Premium Membership
 *               description:
 *                 type: string
 *                 description: Description of the plan
 *                 example: Access to all premium features and exclusive content.
 *               categories:
 *                 type: array
 *                 description: List of subscription categories for the plan
 *                 items:
 *                   type: object
 *                   required:
 *                     - duration
 *                     - price
 *                   properties:
 *                     duration:
 *                       type: string
 *                       description: Billing cycle duration
 *                       enum: [monthly, yearly]
 *                       example: monthly
 *                     price:
 *                       type: number
 *                       description: Price of the subscription category in your currency
 *                       minimum: 0
 *                       example: 4500
 *                     features:
 *                       type: array
 *                       description: List of features included in this category
 *                       items:
 *                         type: string
 *                       example:
 *                         - Ad-free experience
 *                         - Priority support
 *                         - Unlimited downloads
 *                     paystackSubscriptionId:
 *                       type: string
 *                       description: Paystack subscription identifier for this category
 *                       example: PLN_6zfouuzmqmts3gg
 *               isActive:
 *                 type: boolean
 *                 description: Whether the plan is active or not
 *                 default: true
 *                 example: true
 *     responses:
 *       201:
 *         description: Plan created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Plan'
 *       400:
 *         description: Validation error
 */
router.post(ROUTE_CREATE_PLAN, adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.createPlan(req, res);
});

/**
 * @swagger
 * /users/cancel-plan:
 *   put:
 *     summary: Cancel current subscription plan
 *     tags: [Plans]
 *     responses:
 *       200:
 *         description: Subscription redeemed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Subscription cancelled successfully
 *       400:
 *         description: Validation error
 */
router.put(ROUTE_CANCEL_PLAN, auth, (req, res) => {
  const userController = new UserController();
  return userController.cancelPlan(req, res);
});

/**
 * @swagger
 * /users/get-all-plans:
 *   get:
 *     summary: Get list of all plans
 *     tags:
 *       - Plans
 *     responses:
 *       200:
 *         description: List of plans
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                     example: 6123abc456def78901234567
 *                   name:
 *                     type: string
 *                     example: premium
 *                   description:
 *                     type: string
 *                     example: Access to all premium features with priority support
 *                   duration:
 *                     type: string
 *                     example: monthly
 *                   price:
 *                     type: number
 *                     example: 29.99
 *                   features:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example:
 *                       - Unlimited projects
 *                       - Priority email support
 *                       - Advanced analytics
 *                   isActive:
 *                     type: boolean
 *                     example: true
 *                   createdAt:
 *                     type: string
 *                     format: date-time
 *                     example: 2023-04-25T12:34:56.789Z
 *                   updatedAt:
 *                     type: string
 *                     format: date-time
 *                     example: 2023-04-26T08:12:34.567Z
 *       400:
 *         description: Invalid query parameters
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_GET_ALL_PLANS, auth, (req, res) => {
  const userController = new UserController();
  return userController.getPlans(req, res);
});

/**
 * @swagger
 * /users/get-plan/{id}:
 *   get:
 *     summary: Get a plan by ID
 *     tags: [Plans]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: The plan ID
 *     responses:
 *       200:
 *         description: The requested plan
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Plan'
 *       404:
 *         description: Plan not found
 */
router.get(ROUTE_GET_PLAN+"/:id", auth, (req, res) => {
  const userController = new UserController();
  return userController.getPlan(req, res);
});

/**
 * @swagger
 * /users/get-subscription-status:
 *   get:
 *     summary: Get the current subscription state of the logged-in user
 *     description: Returns the user's active subscription details including plan information, coach, payment state, and billing cycle. Requires authentication.
 *     tags:
 *       - Plans
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription state retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Subscription state retrieved successfully
 *                 subscription:
 *                   type: object
 *                   nullable: true
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 66b123abcde23456789f0123
 *                     user:
 *                       type: string
 *                       example: 66a111abcde23456789f0111
 *                     coachId:
 *                       type: string
 *                       example: 66a222abcde23456789f0222
 *                     planId:
 *                       type: string
 *                       example: 66a333abcde23456789f0333
 *                     categoryId:
 *                       type: string
 *                       example: 66a444abcde23456789f0444
 *                     status:
 *                       type: string
 *                       enum: [active, pending, cancelled, expired]
 *                       example: active
 *                     startDate:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-09-01T10:20:00.000Z
 *                     currentPeriodEnd:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-10-01T10:20:00.000Z
 *                     nextPaymentDate:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-10-01T10:20:00.000Z
 *                     lastPaymentAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-09-01T10:20:00.000Z
 *                     cancelledAt:
 *                       type: string
 *                       format: date-time
 *                       nullable: true
 *                       example: null
 *                     paystackSubscriptionId:
 *                       type: string
 *                       example: SUB_1234567890
 *                     subscriptionCode:
 *                       type: string
 *                       example: SUB_CODE_abc123
 *                     paystackAuthorizationToken:
 *                       type: string
 *                       example: AUTH_token_123
 *                     authorizationCode:
 *                       type: string
 *                       example: AUTH_abc123xyz
 *                     planCode:
 *                       type: string
 *                       example: PLN_premium_monthly
 *                     isGift:
 *                       type: boolean
 *                       example: false
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-09-01T10:20:00.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2025-09-01T10:20:00.000Z
 *       401:
 *         description: Unauthorized - User not logged in or invalid token
 *       404:
 *         description: User not found or subscription not found
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_GET_SUBSCRIPTION_STATUS, auth, (req, res) => {
  const userController = new UserController();
  return userController.getSubscriptionStatus(req, res);
});

/**
 * @swagger
 * /users/update-plan/{id}:
 *   put:
 *     summary: Update a plan by ID
 *     tags: [Plans]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: The plan ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Plan'
 *     responses:
 *       200:
 *         description: Plan updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Plan'
 *       404:
 *         description: Plan not found
 */
router.put(ROUTE_UPDATE_PLAN, adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.updatePlan(req, res);
});

/**
 * @swagger
 * /users/delete-plan/{id}:
 *   delete:
 *     summary: Delete a plan by ID
 *     tags: [Plans]
 *     parameters:
 *       - in: path
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: The plan ID
 *     responses:
 *       200:
 *         description: Plan deleted successfully
 *       404:
 *         description: Plan not found
 */
router.delete(ROUTE_DELETE_PLAN, adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.deletePlan(req, res);
});

/**
 * @swagger
 * /users/get-weight-improvement-tips:
 *   get:
 *     summary: Get weight improvement tips based on logged-in user's weight and height
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
  *     parameters:
 *       - in: query
 *         name: userId
 *         required: false
 *         schema:
 *           type: string
 *         description: user id
 *     responses:
 *       200:
 *         description: Weight improvement tips returned successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: array
 *                   description: List of weight improvement tips
 *                   items:
 *                     type: string
 *                   example: [
 *                     "Maintain a balanced diet with appropriate portion sizes.",
 *                     "Include regular physical activity such as walking or jogging.",
 *                     "Stay hydrated by drinking plenty of water throughout the day.",
 *                     "Avoid excessive consumption of processed and sugary foods."
 *                   ]
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.put(ROUTE_LOG_SLEEP, auth, (req, res) => {
  const userController = new UserController();
  return userController.logSleep(req, res);
});

/**
 * @swagger
 * /users/get-weight-improvement-tips:
 *   get:
 *     summary: Get weight improvement tips based on user's weight and height
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: weightKg
 *         required: true
 *         schema:
 *           type: number
 *           minimum: 1
 *         description: User's weight in kilograms
 *       - in: query
 *         name: heightCm
 *         required: true
 *         schema:
 *           type: number
 *           minimum: 30
 *         description: User's height in centimeters
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *         description: User id
 *     responses:
 *       200:
 *         description: Weight improvement tips returned successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: array
 *                   items:
 *                     type: string
 *                   description: List of weight improvement tips
 *       400:
 *         description: Invalid input data (e.g., missing or out of range weight/height)
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_WEIGHT_IMPROVEMENT_TIPS, auth, (req, res) => {
  const userController = new UserController();
  return userController.getWeightImprovementTips(req, res);
});

/**
* @swagger
* /users/log-water:
*   put:
*     summary: Log or update today's water intake in litres
*     tags: [Water]
*     security:
*       - bearerAuth: []
*     requestBody:
*       description: Amount of water consumed today (in litres)
*       required: true
*       content:
*         application/json:
*           schema:
*             type: object
*             required:
*               - litres
*             properties:
*               litres:
*                 type: number
*                 minimum: 0
*                 example: 1.5
*     responses:
*       200:
*         description: Water intake logged or updated
*         content:
*           application/json:
*             schema:
*               type: object
*               properties:
*                 message:
*                   type: string
*                   example: Water intake updated
*       401:
*         description: Unauthorized
*       500:
*         description: Server error
*/
router.put(ROUTE_LOG_WATER, auth, (req, res) => {
  const userController = new UserController();
  return userController.logWater(req, res);
});

/**
 * @swagger
 * /users/get-sleep-logs:
 *   get:
 *     summary: Get sleep hours for the past 7 days
 *     tags: [Sleep]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         required: false
 *         schema:
 *           type: string
 *         description: user id
 *     responses:
 *       200:
 *         description: Sleep data for the last 7 days
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       date:
 *                         type: string
 *                         format: date
 *                         example: "2025-08-13"
 *                       hours:
 *                         type: number
 *                         example: 6.5
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_SLEEP_LOGS, auth, (req, res) => {
  const userController = new UserController();
  return userController.getSleepLog(req, res);
});

/**
 * @swagger
 * /users/get-water-logs:
 *   get:
 *     summary: Get today's water intake
 *     tags: [Water]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         required: false
 *         schema:
 *           type: string
 *         description: user id
 *     responses:
 *       200:
 *         description: Today's water intake data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 date:
 *                   type: string
 *                   format: date
 *                   example: "2025-08-14"
 *                 litres:
 *                   type: number
 *                   example: 1.5
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_WATER_LOGS, auth, (req, res) => {
  const userController = new UserController();
  return userController.getWaterLog(req, res);
});

/**
 * @swagger
 * /users/get-notifications:
 *   get:
 *     summary: Get notifications for the authenticated user
 *     description: Returns a list of notifications with title, description, and formatted time (e.g., "Tue, 12:09 PM").
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []   # Assuming JWT Bearer token auth
 *     parameters:
 *       - in: query
 *         name: isRead
 *         required: false
 *         schema:
 *           type: boolean
 *         description: Filter notifications by read status (true = read, false = unread)
 *     responses:
 *       200:
 *         description: List of notifications retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 notifications:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         description: Notification ID
 *                         example: "64df2139a1e4f3c00123abcd"
 *                       userId:
 *                         type: string
 *                         description: User ID
 *                         example: "64df2139a1e4f3c00123abcd"
 *                       title:
 *                         type: string
 *                         description: Notification title
 *                         example: "Workout Reminder"
 *                       body:
 *                         type: string
 *                         description: Notification body or message
 *                         example: "Don't forget to complete your workout today!"
 *                       type:
 *                         type: string
 *                         description: The category or type of notification
 *                         enum: ['streak', 'weight', 'challenge', 'system']
 *                         example: "streak"
 *                       isRead:
 *                         type: boolean
 *                         description: Whether the notification has been read
 *                         example: true
 *       401:
 *         description: Unauthorized - user not authenticated
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_NOTIFICATIONS, auth, (req, res) => {
  const userController = new UserController();
  return userController.getNotifications(req, res);
});

/**
 * @swagger
 * /users/get-unread-notifications-count:
 *   get:
 *     summary: Get unread notifications count for the authenticated user
 *     description: Returns the total number of unread notifications for the authenticated user.
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []   # Assuming JWT Bearer token auth
 *     responses:
 *       200:
 *         description: Unread notification count retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: integer
 *                   description: value of unread notifications message
 *                   example: 10
 *       401:
 *         description: Unauthorized - user not authenticated
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_UNREAD_NOTIFICATIONS_COUNT, auth, (req, res) => {
  const userController = new UserController();
  return userController.getUnreadNotificationsCount(req, res);
});

/**
 * @swagger
 * /users/broadcast-notification:
 *   post:
 *     summary: Send a notification to all regular users (excluding coaches and admins)
 *     tags:
 *       - Users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - description
 *             properties:
 *               title:
 *                 type: string
 *                 description: The notification title
 *                 example: Your workout streak is alive
 *               body:
 *                 type: string
 *                 description: The notification message body
 *                 example: You have logged workouts for day 2. Keep it going - Consistency is your secret weapon!
 *               type:
 *                 type: string
 *                 description: Notification description
 *                 enum: ['streak', 'weight', 'challenge', 'system']
 *                 example: "streak"
 *     responses:
 *       200:
 *         description: Notification sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Notification sent to 150 users successfully
 *       400:
 *         description: Bad request - missing title or description
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Title and description are required
 *       404:
 *         description: No regular users found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: No regular users found
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Internal server error
 */
router.post(ROUTE_BROADCAST_NOTIFICATION, adminAuth, (req, res) => {
  const userController = new UserController();
  return userController.broadcastNotification(req, res);
});

/**
 * @swagger
 * /users/mark-notification-as-read:
 *   post:
 *     summary: Mark multiple notifications as read
 *     description: Mark one or more notifications as read using their IDs.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       description: Array of notification IDs to mark as read.
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               notificationids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["60d5ecf5f0b5f78c3fef9d87", "60d5ecf5f0b5f78c3fef9d88"]
 *     responses:
 *       200:
 *         description: Notifications marked as read successfully
 *       400:
 *         description: Invalid request body
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post(ROUTE_MARK_NOTIFICATION_AS_READ, auth, (req, res) => {
  const userController = new UserController();
  return userController.markNotificationAsRead(req, res);
});

/**
 * @swagger
 * /users/mark-all-notifications-as-read:
 *   post:
 *     summary: Mark all notifications as read
 *     description: Mark all notifications for the authenticated user as read.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       description: No request body needed.
 *       required: false
 *     responses:
 *       200:
 *         description: All notifications marked as read successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: All notifications marked as read successfully
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.post(ROUTE_MARK_ALL_NOTIFICATIONS_AS_READ, auth, (req, res) => {
  const userController = new UserController();
  return userController.markAllNotificationsAsRead(req, res);
});

/**
 * @swagger
 * /users/delete-notifications:
 *   delete:
 *     summary: Delete multiple notifications
 *     description: Delete one or more notifications by their IDs.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       description: Array of notification IDs to delete.
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               notificationids:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["60d5ecf5f0b5f78c3fef9d87", "60d5ecf5f0b5f78c3fef9d88"]
 *     responses:
 *       200:
 *         description: Notifications deleted successfully
 *       400:
 *         description: Invalid request body
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.delete(ROUTE_DELETE_NOTIFICATIONS, auth, (req, res) => {
  const userController = new UserController();
  return userController.deleteNotifications(req, res);
});

/**
 * @swagger
 * /users/delete-all-notifications:
 *   delete:
 *     summary: Delete multiple notifications
 *     description: Delete one or more notifications by their IDs.
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Notifications deleted successfully
 *       400:
 *         description: Invalid request body
 *       401:
 *         description: Unauthorized access
 *       500:
 *         description: Server error
 */
router.delete(ROUTE_DELETE_ALL_NOTIFICATIONS, auth, (req, res) => {
  const userController = new UserController();
  return userController.deleteAllNotifications(req, res);
});

/**
 * @swagger
 * /users/update-device-token:
 *   put:
 *     summary: Update the device token for push notifications
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               deviceToken:
 *                 type: string
 *                 example: ceieswodjkafrdsf
 *                 description: The new device token for push notifications
 *     responses:
 *       200:
 *         description: Devicve token updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Device token updated successfully.
 *       400:
 *         description: Bad request (e.g. incorrect device token, mismatch, or missing fields)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Device token is incorrect.
 *       401:
 *         description: Unauthorized (missing or invalid token)
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.put(ROUTE_UPDATE_DEVICE_TOKEN, auth, (req, res) => {
  const userController = new UserController();
  return userController.updateDeviceToken(req, res);
});

/**
 * @swagger
 * /users/verify-phone-number:
 *   post:
 *     summary: Send otp to verify phone number
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               phoneNumber:
 *                 type: string
 *                 example: "08137327372"
 *                 description: The user phone number
 *     responses:
 *       200:
 *         description: code sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: code sent successfully.
 *       400:
 *         description: Bad request (e.g. incorrect device token, mismatch, or missing fields)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Device token is incorrect.
 *       401:
 *         description: Unauthorized (missing or invalid token)
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.post(ROUTE_VERIFY_PHONE_NUMBER, auth, (req, res) => {
  const userController = new UserController();
  return userController.verifyPhoneNumber(req, res);
});

/**
 * @swagger
 * /users/update-phone-number:
 *   post:
 *     summary: Update the user phone number
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               phoneNumber:
 *                 type: string
 *                 example: "08138483848"
 *                 description: The phone number of the user
 *               code:
 *                 type: string
 *                 example: 53433
 *                 description: The otp sent
 *     responses:
 *       200:
 *         description: password updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: password updated successfully.
 *       400:
 *         description: Bad request (e.g. incorrect device token, mismatch, or missing fields)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: phone number is incorrect.
 *       401:
 *         description: Unauthorized (missing or invalid token)
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */
router.post(ROUTE_UPDATE_PHONE_NUMBER, auth, (req, res) => {
  const userController = new UserController();
  return userController.verifyCodeToPhoneNumber(req, res);
});

/**
 * @swagger
 * /users/coach-dashboard:
 *   get:
 *     summary: Get coach dashboard data (engagements, unread messages, new chats)
 *     description: Returns daily statistics for the coach — total engagements (calls + chats), unread messages, and new chats for the current day.
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: object
 *                   properties:
 *                     engagementsCountCalls:
 *                       type: integer
 *                       example: 12
 *                       description: Total number of calls today
 *                     engagementsCountChats:
 *                       type: integer
 *                       example: 12
 *                       description: Total number of chats today
 *                     unreadCount:
 *                       type: integer
 *                       example: 5
 *                       description: Total unread messages for the coach
 *                     totalNewChats:
 *                       type: integer
 *                       example: 3
 *                       description: Number of unique users the coach chatted with today
 *       400:
 *         description: Bad request (invalid parameters or missing data)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Invalid request parameters.
 *       401:
 *         description: Unauthorized (missing or invalid token)
 *       404:
 *         description: Data not found for the coach
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_COACH_DASHBOARD, auth, (req, res) => {
  const userController = new UserController();
  return userController.coachDashboardData(req, res);
});

/**
 * @swagger
 * /users/delete-user:
 *   delete:
 *     summary: Delete a logged user by ID
 *     tags: [Users]
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       404:
 *         description: User not found
 */
router.delete(ROUTE_DELETE_USER, auth, (req, res) => {
  const userController = new UserController();
  return userController.deleteUser(req, res);
});

/**
 * @swagger
 * /users/customer-support:
 *   get:
 *     summary: Get customer support
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: The customer support details object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 whatsappNumber:
 *                   type: string
 *                   description: Whatsapp number
 *                   example: 0811111111
 *                 supportEmail:
 *                   type: string
 *                   format: email
 *                   description: User's email address
 *                   example: johndoe@example.com
 *                 supportCall:
 *                   type: string
 *                   description: admin's phone number
 *                   example: 08151128383
 *       500:
 *         description: Server error
 */
router.get(ROUTE_CUSTOMER_SUPPORT, [auth], (req, res) => {
  const userController = new UserController();
  return userController.customerSupport(req, res);
});

/**
 * @swagger
 * /users/contact-us-action:
 *   get:
 *     summary: Send contact us email
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: The contact us details object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 name:
 *                   type: string
 *                   description: User's name
 *                   example: "john doe"
 *                 email:
 *                   type: string
 *                   format: email
 *                   description: User's email address
 *                   example: johndoe@example.com
 *                 phoneNumber:
 *                   type: string
 *                   description: user's phone number
 *                   example: 08151128383
 *                 message:
 *                   type: string
 *                   description: message of the email
 *                   example: "Hello, I am john doe"
 *       500:
 *         description: Server error
 */
router.post(ROUTE_CONTACT_US_ACTION, (req, res) => {
  const userController = new UserController();
  return userController.contactUsAction(req, res);
});

/**
 * @swagger
 * /users/coach-guidance:
 *   post:
 *     summary: Create a new coach guidance entry
 *     tags:
 *       - Users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               text:
 *                 type: string
 *                 description: The guidance text provided by the coach
 *                 example: "Increase your protein intake and follow this workout routine."
 *               coachId:
 *                 type: string
 *                 description: The ID of the coach creating the guidance
 *                 example: "65fa3c4b92b7f62c9c34a801"
 *               userId:
 *                 type: string
 *                 description: The ID of the user receiving the guidance
 *                 example: "65fa3c4b92b7f62c9c34a802"
 *               status:
 *                 type: string
 *                 description: Status of the guidance
 *                 enum: ["pending", "done", "seen"]
 *                 example: "pending | seen | done"
 *     responses:
 *       201:
 *         description: The created coach guidance object
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 _id:
 *                   type: string
 *                   example: "67af4b2c93d2f73a0fe3c199"
 *                 text:
 *                   type: string
 *                   example: "Increase your protein intake and follow this workout routine."
 *                 coachId:
 *                   type: string
 *                   example: "65fa3c4b92b7f62c9c34a801"
 *                 userId:
 *                   type: string
 *                   example: "65fa3c4b92b7f62c9c34a802"
 *                 status:
 *                   type: string
 *                   example: "pending"
 *                 planType:
 *                   type: string
 *                   example: "workout"
 *                 createdAt:
 *                   type: string
 *                   format: date-time
 *                   example: "2025-01-24T14:32:00.123Z"
 *                 updatedAt:
 *                   type: string
 *                   format: date-time
 *                   example: "2025-01-24T14:32:00.123Z"
 *       500:
 *         description: Server error
 */
router.post(ROUTE_POST_COACH_GUIDANCE, [auth], (req, res) => {
  const userController = new UserController();
  return userController.postCoachGuidance(req, res);
});

/**
 * @swagger
 * /users/update-coach-guidance/{id}:
 *   put:
 *     summary: Update coach guidance details
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: The ID of the guidance to update
 *         schema:
 *           type: string
 *           example: "67af4b2c93d2f73a0fe3c199"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               text:
 *                 type: string
 *                 description: Updated guidance text
 *                 example: "Updated workout plan with new cardio schedule."
 *               planType:
 *                 type: string
 *                 enum: ["diet", "workout"]
 *                 description: Updated plan type
 *                 example: "diet"
 *     responses:
 *       200:
 *         description: Guidance successfully updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Guidance updated successfully"
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: "67af4b2c93d2f73a0fe3c199"
 *                     text:
 *                       type: string
 *                       example: "Updated workout plan with new cardio schedule."
 *                     planType:
 *                       type: string
 *                       example: "diet"
 *                     status:
 *                       type: string
 *                       example: "pending"
 *       404:
 *         description: Guidance not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_UPDATE_COACH_GUIDANCE+"/:id", [auth], (req, res) => {
  const userController = new UserController();
  return userController.updateCoachGuidance(req, res);
});

/**
 * @swagger
 * /users/update-coach-guidance-as-done/{id}:
 *   put:
 *     summary: Mark a coach guidance as done
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: The ID of the guidance to mark as done
 *         schema:
 *           type: string
 *           example: "67af4b2c93d2f73a0fe3c199"
 *     responses:
 *       200:
 *         description: Guidance successfully marked as done
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Guidance marked as done"
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: "67af4b2c93d2f73a0fe3c199"
 *                     status:
 *                       type: string
 *                       example: "done"
 *       404:
 *         description: Guidance not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_UPDATE_COACH_GUIDANCE_AS_DONE+"/:id", [auth], (req, res) => {
  const userController = new UserController();
  return userController.updateCoachGuidanceAsDone(req, res);
});

/**
 * @swagger
 * /users/update-coach-guidance-as-seen/{id}:
 *   put:
 *     summary: Mark a coach guidance as seen
 *     tags:
 *       - Users
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: The ID of the guidance to mark as seen
 *         schema:
 *           type: string
 *           example: "67af4b2c93d2f73a0fe3c199"
 *     responses:
 *       200:
 *         description: Guidance successfully marked as seen
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Guidance marked as seen"
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: "67af4b2c93d2f73a0fe3c199"
 *                     status:
 *                       type: string
 *                       example: "seen"
 *       404:
 *         description: Guidance not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_UPDATE_COACH_GUIDANCE_AS_SEEN+"/:id", [auth], (req, res) => {
  const userController = new UserController();
  return userController.updateCoachGuidanceAsSeen(req, res);
});

/**
 * @swagger
 * /users/get-user-coach-guidance:
 *   get:
 *     summary: Retrieve all coach guidance entries
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: A list of all coach guidance entries
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                     example: "67af4b2c93d2f73a0fe3c199"
 *                   text:
 *                     type: string
 *                     example: "Increase your protein intake and follow this workout routine."
 *                   coachId:
 *                     type: string
 *                     example: "65fa3c4b92b7f62c9c34a801"
 *                   userId:
 *                     type: string
 *                     example: "65fa3c4b92b7f62c9c34a802"
 *                   status:
 *                     type: string
 *                     example: "pending"
 *                   planType:
 *                     type: string
 *                     example: "workout"
 *                   createdAt:
 *                     type: string
 *                     format: date-time
 *                     example: "2025-01-24T14:32:00.123Z"
 *                   updatedAt:
 *                     type: string
 *                     format: date-time
 *                     example: "2025-01-24T14:32:00.123Z"
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_USER_COACH_GUIDANCE, [auth], (req, res) => {
  const userController = new UserController();
  return userController.getUserCoachGuidance(req, res);
});

/**
 * @swagger
 * /users/set-activity-reminder:
 *   post:
 *     summary: Create a reminder for a user
 *     tags:
 *       - Users
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               dayOfWeek:
 *                 type: string
 *                 description: The day of the week for the reminder
 *                 enum: ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
 *                 example: "monday"
 *               time:
 *                 type: string
 *                 description: Time of the reminder in HH:MM format (24-hour)
 *                 example: "08:30"
 *     responses:
 *       201:
 *         description: Reminder successfully created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Reminder set successfully"
 *       400:
 *         description: Invalid input data
 *       500:
 *         description: Server error
 */
router.post(ROUTE_SET_ACTIVITY_REMINDER, [auth], (req, res) => {
  const userController = new UserController();
  return userController.setActivityReminder(req, res);
});

/**
 * @swagger
 * /users/weight-analysis:
 *   get:
 *     summary: Retrieve weight trend analysis
 *     tags:
 *       - Users
 *     description: >
 *       Returns a weight analysis including trend summary and graph data
 *       based on the selected time range (e.g. 1W, 1M, 6M, 1Y, ALL).
 *       Weights are normalized to kilograms (kg).
 *
 *     parameters:
 *       - in: query
 *         name: range
 *         required: false
 *         schema:
 *           type: string
 *           enum: [1W, 1M, 6M, 1Y, ALL]
 *           example: 1W
 *         description: Time range for weight analysis (defaults to 1W)
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           example: 60d21b4667d0d8992e610c85
 *         description: userId for the analysis
 *     responses:
 *       200:
 *         description: Weight analysis data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 meta:
 *                   type: object
 *                   properties:
 *                     range:
 *                       type: string
 *                       example: 1W
 *                     unit:
 *                       type: string
 *                       example: kg
 *
 *                 summary:
 *                   type: object
 *                   nullable: true
 *                   properties:
 *                     current_weight:
 *                       type: number
 *                       example: 72.4
 *                     bmi:
 *                       type: number
 *                       example: 72
 *                     previous_weight:
 *                       type: number
 *                       example: 71.2
 *                     growth_percentage:
 *                       type: number
 *                       example: 1.7
 *                     trend_direction:
 *                       type: string
 *                       enum: [up, down, stable]
 *                       example: up
 *
 *                 graph_data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       date:
 *                         type: string
 *                         format: date
 *                         example: "2025-01-03"
 *                         description: ISO date for the data point
 *                       weight:
 *                         type: number
 *                         nullable: true
 *                         example: 72.1
 *                         description: Weight value in kg (carried forward if missing)
 *                       label:
 *                         type: string
 *                         example: Mon
 *                         description: Formatted label for graph display
 *
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get(ROUTE_WEIGHT_ANALYSIS, [auth], (req, res) => {
  const userController = new UserController();
  return userController.weightAnalysis(req, res);
});

/**
 * @swagger
 * /users/bmi-analysis:
 *   get:
 *     summary: Retrieve bmi trend analysis
 *     tags:
 *       - Users
 *     description: >
 *       Returns a bmi analysis including trend summary and graph data
 *       based on the selected time range (e.g. 1W, 1M, 6M, 1Y, ALL).
 *       Weights are normalized to kilograms (kg).
 *     parameters:
 *       - in: query
 *         name: range
 *         required: false
 *         schema:
 *           type: string
 *           enum: [1W, 1M, 6M, 1Y, ALL]
 *           example: 1W
 *         description: Time range for weight analysis (defaults to 1W)
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           example: 60d21b4667d0d8992e610c85
 *         description: userId for the analysis
 *     responses:
 *       200:
 *         description: BmI analysis data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 meta:
 *                   type: object
 *                   properties:
 *                     range:
 *                       type: string
 *                       example: 1W
 *                     unit:
 *                       type: string
 *                       example: kg
 *
 *                 summary:
 *                   type: object
 *                   nullable: true
 *                   properties:
 *                     current_weight:
 *                       type: number
 *                       example: 72.4
 *                     previous_weight:
 *                       type: number
 *                       example: 71.2
 *                     growth_percentage:
 *                       type: number
 *                       example: 1.7
 *                     trend_direction:
 *                       type: string
 *                       enum: [up, down, stable]
 *                       example: up
 *
 *                 graph_data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       date:
 *                         type: string
 *                         format: date
 *                         example: "2025-01-03"
 *                         description: ISO date for the data point
 *                       bmi:
 *                         type: number
 *                         nullable: true
 *                         example: 72.1
 *                         description: Weight value in kg (carried forward if missing)
 *                       label:
 *                         type: string
 *                         example: Mon
 *                         description: Formatted label for graph display
 *
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get(ROUTE_BMI_ANALYSIS, [auth], (req, res) => {
  const userController = new UserController();
  return userController.weightAnalysis(req, res);
});

/**
 * @swagger
 * /users/get-coach-subscribed-users:
 *   get:
 *     summary: Get list of users subscribed to a coach
 *     tags:
 *       - Users
 *     responses:
 *       200:
 *         description: List of users subscribed to a coach
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                     example: 60d21b4667d0d8992e610c85
 *                   firstName:
 *                     type: string
 *                     example: Jane
 *                   lastName:
 *                     type: string
 *                     example: Doe
 *                   specialty:
 *                     type: array
 *                     items:
 *                       type: string
 *                     example: ["yoga", "meditation"]
 *                   userType:
 *                     type: string
 *                     example: coach
 *                   image:
 *                     type: object
 *                     properties:
 *                       imageUrl:
 *                         type: string
 *                         example: https://example.com/jane.jpg
 *                       publicId:
 *                         type: string
 *                         example: abc123
 *       400:
 *         description: Invalid query parameters
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_GET_COACH_SUBSCRIBED_USERS, [coachAuth], (req, res) => {
  const userController = new UserController();
  return userController.getCoachSubscribedUser(req, res);
});

/**
 * @swagger
 * /users/get-client-growth-stats:
 *   get:
 *     summary: Get client, chat, and call growth statistics for a coach
 *     tags:
 *       - Users
 *     description: >
 *       Returns total and daily growth statistics (clients, chats, audio calls,
 *       video calls, and subscriptions) for the logged-in coach.
 *     parameters:
 *       - in: query
 *         name: range
 *         required: false
 *         schema:
 *           type: string
 *           enum: [today, yesterday, last7days, last30days]
 *           example: today
 *         description: range for the coach growth analysis (defaults to today)
 *     responses:
 *       200:
 *         description: Growth statistics fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: object
 *                       properties:
 *                         totalChats:
 *                           type: integer
 *                           example: 66
 *                         totalAudioCalls:
 *                           type: integer
 *                           example: 31
 *                         totalVideoCalls:
 *                           type: integer
 *                           example: 3
 *                         totalSubs:
 *                           type: integer
 *                           example: 0
 *                         today:
 *                           type: object
 *                           properties:
 *                             clients:
 *                               type: integer
 *                               example: 0
 *                             chats:
 *                               type: integer
 *                               example: 0
 *                             audioCalls:
 *                               type: integer
 *                               example: 0
 *                             videoCalls:
 *                               type: integer
 *                               example: 0
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_CLIENT_GROWTH_STATS, [coachAuth], (req, res) => {
  const userController = new UserController();
  return userController.getClientGrowthStats(req, res);
});

/**
 * @swagger
 * /users/get-coach-performance-graph:
 *   get:
 *     summary: Get weekly performance statistics for a coach
 *     tags:
 *       - Users
 *     description:
 *       Returns weekly performance statistics (total chats, calls, and subscriptions)
 *       grouped by day (Monday to Sunday) for this week and last week
 *       for the logged-in coach.
 *     responses:
 *       200:
 *         description: Weekly performance statistics fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     message:
 *                       type: object
 *                       properties:
 *                         thisWeek:
 *                           type: object
 *                           properties:
 *                             monday:
 *                               type: integer
 *                               example: 0
 *                             tuesday:
 *                               type: integer
 *                               example: 0
 *                             wednesday:
 *                               type: integer
 *                               example: 0
 *                             thursday:
 *                               type: integer
 *                               example: 0
 *                             friday:
 *                               type: integer
 *                               example: 0
 *                             saturday:
 *                               type: integer
 *                               example: 0
 *                             sunday:
 *                               type: integer
 *                               example: 0
 *                         lastWeek:
 *                           type: object
 *                           properties:
 *                             monday:
 *                               type: integer
 *                               example: 0
 *                             tuesday:
 *                               type: integer
 *                               example: 0
 *                             wednesday:
 *                               type: integer
 *                               example: 0
 *                             thursday:
 *                               type: integer
 *                               example: 0
 *                             friday:
 *                               type: integer
 *                               example: 0
 *                             saturday:
 *                               type: integer
 *                               example: 0
 *                             sunday:
 *                               type: integer
 *                               example: 0
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_COACH_PERFORMANCE_GRAPH, [coachAuth], (req, res) => {
  const userController = new UserController();
  return userController.getCoachWeeklyPerformanceGraph(req, res);
});

/**
 * @swagger
 * /users/my-coupons:
 *   get:
 *     summary: Get all coupons created by the authenticated user
 *     tags:
 *       - Coupon
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of coupons created by the authenticated user
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                     example: 64f1a2b3c4d5e6f789012345
 *                   giftedByUserId:
 *                     type: string
 *                     example: 64f1a2b3c4d5e6f789012346
 *                   usedByUserId:
 *                     type: string
 *                     nullable: true
 *                     example: 64f1a2b3c4d5e6f789012347
 *                   planId:
 *                     type: string
 *                     example: premium-monthly
 *                   code:
 *                     type: string
 *                     example: GIFT-ABC123
 *                   recipientEmail:
 *                     type: string
 *                     example: user@example.com
 *                   phoneNumber:
 *                     type: string
 *                     example: +2348012345678
 *                   expiresAt:
 *                     type: string
 *                     format: date-time
 *                     example: 2026-12-31T23:59:59.000Z
 *                   used:
 *                     type: boolean
 *                     example: false
 *                   reference:
 *                     type: string
 *                     example: PSK_123456789
 *                   subscriptionCode:
 *                     type: string
 *                     nullable: true
 *                     example: SUB_xxxxxxxxx
 *                   amount:
 *                     type: number
 *                     example: 5000
 *                   createdAt:
 *                     type: string
 *                     format: date-time
 *                     example: 2026-07-31T10:15:30.000Z
 *                   updatedAt:
 *                     type: string
 *                     format: date-time
 *                     example: 2026-07-31T10:15:30.000Z
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_MY_COUPONS, [auth], (req, res) => {
  const userController = new UserController();
  return userController.myCoupons(req, res);
});


/**
 * @swagger
 * /users/coupon-balance:
 *   get:
 *     summary: Get the authenticated user's coupon balance
 *     tags:
 *       - Coupon
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Coupon balance retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 userId:
 *                   type: string
 *                   example: 64f1a2b3c4d5e6f789012346
 *                 balance:
 *                   type: number
 *                   example: 7500
 *                 createdAt:
 *                   type: string
 *                   format: date-time
 *                   example: 2026-07-31T10:15:30.000Z
 *                 updatedAt:
 *                   type: string
 *                   format: date-time
 *                   example: 2026-08-01T08:20:10.000Z
 *       404:
 *         description: Coupon balance not found
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get(ROUTE_COUPON_BALANCE, [auth], (req, res) => {
  const userController = new UserController();
  return userController.couponBalance(req, res);
});


/**
 * @swagger
 * /users/get-subscription-stats:
 *   get:
 *     summary: Get the authenticated user's subscription and coupon statistics
 *     description: |
 *       Retrieves the authenticated user's coupon usage, gifts sent,
 *       gifts received, current subscription, subscription history,
 *       and the number of days remaining on the active subscription.
 *     tags:
 *       - Users
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Subscription and coupon statistics retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 coupons:
 *                   type: object
 *                   properties:
 *
 *                     used:
 *                       type: array
 *                       description: Coupons redeemed by the authenticated user
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012346
 *
 *                           code:
 *                             type: string
 *                             example: SUMMER2026
 *
 *                           planId:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012347
 *
 *                           giftedByUserId:
 *                             type: object
 *                             nullable: true
 *                             description: User who gifted the coupon
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012348
 *                               firstName:
 *                                 type: string
 *                                 example: Jane
 *                               lastName:
 *                                 type: string
 *                                 example: Doe
 *                               email:
 *                                 type: string
 *                                 format: email
 *                                 example: jane.doe@example.com
 *
 *                           usedByUserId:
 *                             type: object
 *                             nullable: true
 *                             description: User who redeemed the coupon
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012346
 *                               firstName:
 *                                 type: string
 *                                 example: John
 *                               lastName:
 *                                 type: string
 *                                 example: Smith
 *                               email:
 *                                 type: string
 *                                 format: email
 *                                 example: john.smith@example.com
 *
 *                           recipientEmail:
 *                             type: string
 *                             format: email
 *                             example: john.smith@example.com
 *
 *                           recipientName:
 *                             type: string
 *                             example: John Smith
 *
 *                           expiresAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-09-01T00:00:00.000Z
 *
 *                           used:
 *                             type: boolean
 *                             example: true
 *
 *                           reference:
 *                             type: string
 *                             example: COUPON-REF-12345
 *
 *                           subscriptionCode:
 *                             type: string
 *                             nullable: true
 *                             example: SUB_123456
 *
 *                           amount:
 *                             type: number
 *                             example: 5000
 *
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-07-31T10:15:30.000Z
 *
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-08-01T08:20:10.000Z
 *
 *                     usedCount:
 *                       type: integer
 *                       example: 2
 *
 *
 *                     giftsSent:
 *                       type: array
 *                       description: Coupons gifted by the authenticated user
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012349
 *
 *                           code:
 *                             type: string
 *                             example: GIFT2026
 *
 *                           planId:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012347
 *
 *                           giftedByUserId:
 *                             type: object
 *                             nullable: true
 *                             description: User who gifted the coupon
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012346
 *                               firstName:
 *                                 type: string
 *                                 example: John
 *                               lastName:
 *                                 type: string
 *                                 example: Smith
 *                               email:
 *                                 type: string
 *                                 format: email
 *                                 example: john.smith@example.com
 *
 *                           usedByUserId:
 *                             type: object
 *                             nullable: true
 *                             description: User who redeemed the coupon
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012350
 *                               firstName:
 *                                 type: string
 *                                 example: Jane
 *                               lastName:
 *                                 type: string
 *                                 example: Doe
 *                               email:
 *                                 type: string
 *                                 format: email
 *                                 example: jane.doe@example.com
 *
 *                           recipientEmail:
 *                             type: string
 *                             format: email
 *                             example: jane.doe@example.com
 *
 *                           recipientName:
 *                             type: string
 *                             example: Jane Doe
 *
 *                           phoneNumber:
 *                             type: string
 *                             example: "+2348012345678"
 *
 *                           expiresAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-09-15T00:00:00.000Z
 *
 *                           used:
 *                             type: boolean
 *                             example: false
 *
 *                           reference:
 *                             type: string
 *                             example: GIFT-REF-12345
 *
 *                           subscriptionCode:
 *                             type: string
 *                             nullable: true
 *                             example: null
 *
 *                           amount:
 *                             type: number
 *                             example: 10000
 *
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-08-01T10:15:30.000Z
 *
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-08-01T10:15:30.000Z
 *
 *                     giftsSentCount:
 *                       type: integer
 *                       example: 3
 *
 *
 *                     giftsReceived:
 *                       type: array
 *                       description: Coupons received by the authenticated user
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012351
 *
 *                           code:
 *                             type: string
 *                             example: FRIENDGIFT2026
 *
 *                           planId:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012347
 *
 *                           giftedByUserId:
 *                             type: object
 *                             nullable: true
 *                             description: User who gifted the coupon
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012352
 *                               firstName:
 *                                 type: string
 *                                 example: Michael
 *                               lastName:
 *                                 type: string
 *                                 example: Brown
 *                               email:
 *                                 type: string
 *                                 format: email
 *                                 example: michael.brown@example.com
 *
 *                           usedByUserId:
 *                             type: object
 *                             nullable: true
 *                             description: User who redeemed the coupon
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012346
 *                               firstName:
 *                                 type: string
 *                                 example: John
 *                               lastName:
 *                                 type: string
 *                                 example: Smith
 *                               email:
 *                                 type: string
 *                                 format: email
 *                                 example: john.smith@example.com
 *
 *                           recipientEmail:
 *                             type: string
 *                             format: email
 *                             example: john.smith@example.com
 *
 *                           recipientName:
 *                             type: string
 *                             example: John Smith
 *
 *                           phoneNumber:
 *                             type: string
 *                             example: "+2348012345678"
 *
 *                           expiresAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-09-30T00:00:00.000Z
 *
 *                           used:
 *                             type: boolean
 *                             example: false
 *
 *                           reference:
 *                             type: string
 *                             example: RECEIVED-REF-12345
 *
 *                           subscriptionCode:
 *                             type: string
 *                             nullable: true
 *                             example: null
 *
 *                           amount:
 *                             type: number
 *                             example: 7500
 *
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-08-05T10:15:30.000Z
 *
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-08-05T10:15:30.000Z
 *
 *                     giftsReceivedCount:
 *                       type: integer
 *                       example: 2
 *
 *
 *                 subscription:
 *                   type: object
 *                   properties:
 *
 *                     active:
 *                       type: boolean
 *                       description: Whether the user currently has an active subscription
 *                       example: true
 *
 *                     current:
 *                       type: object
 *                       nullable: true
 *                       description: The user's current active subscription
 *                       properties:
 *
 *                         _id:
 *                           type: string
 *                           example: 64f1a2b3c4d5e6f789012353
 *
 *                         user:
 *                           type: string
 *                           example: 64f1a2b3c4d5e6f789012346
 *
 *                         planId:
 *                           type: object
 *                           nullable: true
 *                           description: Populated subscription plan
 *                           properties:
 *                             _id:
 *                               type: string
 *                               example: 64f1a2b3c4d5e6f789012354
 *                             name:
 *                               type: string
 *                               example: Premium Plan
 *                             description:
 *                               type: string
 *                               example: Access to premium coaching and support features
 *                             categories:
 *                               type: array
 *                               description: Available categories in the subscription plan
 *                               items:
 *                                 type: object
 *                                 properties:
 *                                   _id:
 *                                     type: string
 *                                     example: 64f1a2b3c4d5e6f789012355
 *                                   duration:
 *                                     type: string
 *                                     enum:
 *                                       - monthly
 *                                       - yearly
 *                                     example: monthly
 *                                   price:
 *                                     type: number
 *                                     example: 29.99
 *                                   paystackSubscriptionId:
 *                                     type: string
 *                                     nullable: true
 *                                     example: PSS_MONTHLY_123456
 *                             features:
 *                               type: array
 *                               items:
 *                                 type: string
 *                               example:
 *                                 - Unlimited coaching sessions
 *                                 - Priority support
 *                                 - Premium resources
 *                             isActive:
 *                               type: boolean
 *                               example: true
 *
 *                         coachId:
 *                           type: object
 *                           nullable: true
 *                           description: Populated coach
 *                           properties:
 *                             _id:
 *                               type: string
 *                               example: 64f1a2b3c4d5e6f789012356
 *                             firstName:
 *                               type: string
 *                               example: John
 *                             lastName:
 *                               type: string
 *                               example: Smith
 *                             email:
 *                               type: string
 *                               format: email
 *                               example: john.smith@example.com
 *
 *                         categoryId:
 *                           type: string
 *                           nullable: true
 *                           description: ID of the selected subscription category
 *                           example: 64f1a2b3c4d5e6f789012355
 *
 *                         status:
 *                           type: string
 *                           enum:
 *                             - active
 *                             - pending
 *                             - cancelled
 *                             - expired
 *                           example: active
 *
 *                         startDate:
 *                           type: string
 *                           format: date-time
 *                           example: 2026-07-22T00:00:00.000Z
 *
 *                         paystackSubscriptionId:
 *                           type: string
 *                           nullable: true
 *                           example: SUB_123456789
 *
 *                         subscriptionCode:
 *                           type: string
 *                           nullable: true
 *                           example: I-123456789
 *
 *                         paystackAuthorizationToken:
 *                           type: string
 *                           nullable: true
 *                           example: null
 *
 *                         currentPeriodEnd:
 *                           type: string
 *                           format: date-time
 *                           nullable: true
 *                           example: 2026-09-08T00:00:00.000Z
 *
 *                         nextPaymentDate:
 *                           type: string
 *                           format: date-time
 *                           nullable: true
 *                           example: 2026-09-08T00:00:00.000Z
 *
 *                         cancelledAt:
 *                           type: string
 *                           format: date-time
 *                           nullable: true
 *                           example: null
 *
 *                         lastPaymentAt:
 *                           type: string
 *                           format: date-time
 *                           nullable: true
 *                           example: 2026-08-08T00:00:00.000Z
 *
 *                         isGift:
 *                           type: boolean
 *                           example: false
 *
 *                         planCode:
 *                           type: string
 *                           nullable: true
 *                           example: PREMIUM_MONTHLY
 *
 *                         authorizationCode:
 *                           type: string
 *                           nullable: true
 *                           example: AUTH_123456789
 *
 *                         paystackEmailToken:
 *                           type: string
 *                           nullable: true
 *                           example: null
 *
 *                         createdAt:
 *                           type: string
 *                           format: date-time
 *                           example: 2026-07-22T00:00:00.000Z
 *
 *                         updatedAt:
 *                           type: string
 *                           format: date-time
 *                           example: 2026-08-08T00:00:00.000Z
 *
 *                     daysLeft:
 *                       type: integer
 *                       description: Number of days remaining on the current active subscription
 *                       example: 24
 *
 *                     history:
 *                       type: array
 *                       description: Complete subscription history for the authenticated user
 *                       items:
 *                         type: object
 *                         properties:
 *
 *                           _id:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012357
 *
 *                           user:
 *                             type: string
 *                             example: 64f1a2b3c4d5e6f789012346
 *
 *                           planId:
 *                             type: object
 *                             nullable: true
 *                             description: Populated subscription plan
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012354
 *                               name:
 *                                 type: string
 *                                 example: Premium Plan
 *                               description:
 *                                 type: string
 *                                 example: Access to premium coaching and support features
 *                               categories:
 *                                 type: array
 *                                 items:
 *                                   type: object
 *                                   properties:
 *                                     _id:
 *                                       type: string
 *                                       example: 64f1a2b3c4d5e6f789012355
 *                                     duration:
 *                                       type: string
 *                                       enum:
 *                                         - monthly
 *                                         - yearly
 *                                       example: monthly
 *                                     price:
 *                                       type: number
 *                                       example: 29.99
 *                                     paystackSubscriptionId:
 *                                       type: string
 *                                       nullable: true
 *                                       example: PSS_MONTHLY_123456
 *                               features:
 *                                 type: array
 *                                 items:
 *                                   type: string
 *                                 example:
 *                                   - Unlimited coaching sessions
 *                                   - Priority support
 *                                   - Premium resources
 *                               isActive:
 *                                 type: boolean
 *                                 example: true
 *
 *                           coachId:
 *                             type: object
 *                             nullable: true
 *                             description: Populated coach
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: 64f1a2b3c4d5e6f789012356
 *                               firstName:
 *                                 type: string
 *                                 example: John
 *                               lastName:
 *                                 type: string
 *                                 example: Smith
 *                               email:
 *                                 type: string
 *                                 format: email
 *                                 example: john.smith@example.com
 *
 *                           categoryId:
 *                             type: string
 *                             nullable: true
 *                             description: ID of the selected subscription category
 *                             example: 64f1a2b3c4d5e6f789012355
 *
 *                           status:
 *                             type: string
 *                             enum:
 *                               - active
 *                               - pending
 *                               - cancelled
 *                               - expired
 *                             example: expired
 *
 *                           startDate:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-06-22T00:00:00.000Z
 *
 *                           paystackSubscriptionId:
 *                             type: string
 *                             nullable: true
 *                             example: SUB_123456789
 *
 *                           subscriptionCode:
 *                             type: string
 *                             nullable: true
 *                             example: I-123456789
 *
 *                           currentPeriodEnd:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *                             example: 2026-07-22T00:00:00.000Z
 *
 *                           nextPaymentDate:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *                             example: 2026-07-22T00:00:00.000Z
 *
 *                           cancelledAt:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *                             example: null
 *
 *                           lastPaymentAt:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *                             example: 2026-07-22T00:00:00.000Z
 *
 *                           isGift:
 *                             type: boolean
 *                             example: false
 *
 *                           planCode:
 *                             type: string
 *                             nullable: true
 *                             example: PREMIUM_MONTHLY
 *
 *                           authorizationCode:
 *                             type: string
 *                             nullable: true
 *                             example: AUTH_123456789
 *
 *                           paystackEmailToken:
 *                             type: string
 *                             nullable: true
 *                             example: null
 *
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-06-22T00:00:00.000Z
 *
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: 2026-07-22T00:00:00.000Z
 *
 *                     historyCount:
 *                       type: integer
 *                       example: 5
 *
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Unauthorized
 *
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: User not found
 *
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Internal server error
 */
router.get(ROUTE_GET_SUBSCRIPTION_STATS, [auth], (req, res) => {
  const userController = new UserController();
  return userController.getSubscriptionStats(req, res);
});



/* ====================================================================== */
/* Client observations update                                             */
/* ====================================================================== */

/**
 * @swagger
 * /users/update-specialties:
 *   put:
 *     summary: Coach adds/removes specialties at any time (even after approval)
 *     tags: [Coach]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               specialty: { type: array, items: { type: string }, example: ["Weight loss", "Strength"] }
 */
router.put(ROUTE_UPDATE_SPECIALTIES, coachAuth, F.updateSpecialties);

/**
 * @swagger
 * /users/inactive-clients:
 *   get:
 *     summary: Coach's clients with no activity for `days` days (default 3)
 *     tags: [Coach]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: days
 *         schema: { type: integer, example: 3 }
 */
router.get(ROUTE_GET_INACTIVE_CLIENTS, coachAuth, F.inactiveClients);

/**
 * @swagger
 * /users/my-coaches:
 *   get:
 *     summary: Coaches the Premium user is subscribed to (each with chatRoomId)
 *     tags: [Subscription]
 *     security: [{ bearerAuth: [] }]
 * /users/add-coach:
 *   post:
 *     summary: Premium user subscribes to an additional coach (max MAX_COACHES_PER_SUBSCRIPTION, default 3)
 *     tags: [Subscription]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { coachId: { type: string } } }
 * /users/remove-coach/{coachId}:
 *   delete:
 *     summary: Premium user removes a coach
 *     tags: [Subscription]
 *     security: [{ bearerAuth: [] }]
 */
router.get(ROUTE_MY_COACHES, auth, F.myCoaches);
router.post(ROUTE_ADD_COACH, auth, F.addCoach);
router.delete(ROUTE_REMOVE_COACH + "/:coachId", auth, F.removeCoach);

/**
 * @swagger
 * /users/gift-overview:
 *   get:
 *     summary: Gift page data - first-time flag, counts (sent/received/used), history and previous recipients
 *     tags: [Subscription]
 *     security: [{ bearerAuth: [] }]
 */
router.get(ROUTE_GIFT_OVERVIEW, auth, F.giftOverview);

/**
 * @swagger
 * /users/quick-stats:
 *   get:
 *     summary: Actionable Quick Stats for the user dashboard (insights with suggested actions)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 * /users/log-steps:
 *   put:
 *     summary: Sync today's step count from the device
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { steps: { type: integer }, date: { type: string, example: "2026-12-04" }, goal: { type: integer } } }
 * /users/get-steps:
 *   get:
 *     summary: Today's steps and history (days, default 7)
 *     tags: [Users]
 *     security: [{ bearerAuth: [] }]
 */
router.get(ROUTE_QUICK_STATS, auth, F.quickStats);
router.put(ROUTE_LOG_STEPS, auth, F.logSteps);
router.get(ROUTE_GET_STEPS, auth, F.getSteps);

module.exports = router;
