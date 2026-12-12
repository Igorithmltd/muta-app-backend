const router = require("express").Router();
const DietController = require("../controllers/diet.controller");
const adminAuth = require("../middlewares/adminAuth");
const auth = require("../middlewares/auth");
const coachAuth = require("../middlewares/coachAuth");
const {
  ROUTE_CREATE_DIET,
  ROUTE_GET_DIET,
  ROUTE_UPDATE_DIET,
  ROUTE_GET_ALL_DIETS,
  ROUTE_DELETE_DIET,
  ROUTE_JOIN_DIET,
  ROUTE_DIET_TASK,
  ROUTE_GET_DIET_ACTION,
  ROUTE_RESET_DIET_ACTION,
  ROUTE_RECOMMENDED_DIETS,
  ROUTE_ACTIVE_DIETS,
  ROUTE_GET_DIET_CATEGORIES,
  ROUTE_SEARCH_DIET_TITLE,
  ROUTE_SEARCH_DIET_BY_CATEGORY,
  ROUTE_GET_COMPLETED_DIET_PLANS,
  ROUTE_GET_DIET_PLAN_MEALS,
  ROUTE_RATE_DIET_PLAN,
  ROUTE_POPULAR_DIET_PLANS,
  ROUTE_TOTAL_COMPLETED_DIET_PLANS,
  ROUTE_CREATE_COACH_RECOMMEND_DIET,
  ROUTE_COACH_RECOMMENDED_DIETS,
} = require("../util/page-route");

/**
 * @swagger
 * /diet/create-diet:
 *   post:
 *     summary: Create a new diet
 *     tags:
 *       - Diets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - description
 *               - category
 *               - calories
 *               - tags
 *               - duration
 *               - dailyMealBreakdown
 *             properties:
 *               image:
 *                 type: object
 *                 properties:
 *                   imageUrl:
 *                     type: string
 *                     example: "https://res.cloudinary.com/your-cloud/image/upload/v123456789/sample.jpg"
 *                   publicId:
 *                     type: string
 *                     example: "sample_public_id"
 *               title:
 *                 type: string
 *                 example: "Third Diet"
 *               description:
 *                 type: string
 *                 example: "This is a balanced diet plan for weight loss"
 *               category:
 *                 type: string
 *                 example: "6863d1d9f94e880960616e38"
 *               calories:
 *                 type: integer
 *                 example: 1200
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["weight loss", "low carb", "high protein"]
 *               recommended:
 *                 type: string
 *                 enum: [YES, NO]
 *                 example: "YES"
 *               status:
 *                 type: string
 *                 enum: [active, inactive]
 *                 default: "active"
 *                 example: "active"
 *               duration:
 *                 type: integer
 *                 example: 7
 *               dailyMealBreakdown:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required:
 *                     - dayLabel
 *                     - meals
 *                   properties:
 *                     dayLabel:
 *                       type: string
 *                       example: "Day 1"
 *                     meals:
 *                       type: array
 *                       items:
 *                         type: object
 *                         required:
 *                           - mealTitle
 *                           - carbs
 *                           - protein
 *                           - fats
 *                           - calories
 *                           - recommendedTime
 *                           - missedBy
 *                           - mealType
 *                         properties:
 *                           mealTitle:
 *                             type: string
 *                             example: "Breakfast"
 *                           mealType:
 *                             type: string
 *                             enum: [breakfast, lunch, dinner, snack]
 *                             example: "breakfast"
 *                           carbs:
 *                             type: integer
 *                             example: 30
 *                           protein:
 *                             type: integer
 *                             example: 50
 *                           fats:
 *                             type: integer
 *                             example: 10
 *                           calories:
 *                             type: integer
 *                             example: 500
 *                           recommendedTime:
 *                             type: string
 *                             example: "07:30:00"
 *                           missedBy:
 *                             type: string
 *                             example: "10:00:00"
 *                           status:
 *                             type: string
 *                             enum: [completed, in-progress, missed, not-started]
 *                             default: "in-progress"
 *                             example: "in-progress"
 *     responses:
 *       201:
 *         description: Diet created successfully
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
 *                   description: Created diet object
 *       400:
 *         description: Invalid input data
 *       500:
 *         description: Server error
 */
router.post(ROUTE_CREATE_DIET, [adminAuth], (req, res) => {
  const dietController = new DietController();
  return dietController.createDiet(req, res);
});

/**
 * @swagger
 * /diet/get-all-diets:
 *   get:
 *     summary: Get all diets (paginated)
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number (default is 1)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page (default is 10)
 *     responses:
 *       200:
 *         description: List of diets returned successfully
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
 *                     diets:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: "6863feb5182f03a90c60ad47"
 *                           title:
 *                             type: string
 *                             example: "third diet"
 *                           description:
 *                             type: string
 *                             example: "third diet description"
 *                           calories:
 *                             type: integer
 *                             example: 54
 *                           duration:
 *                             type: integer
 *                             example: 5
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: ["here", "there"]
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/image.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "public_id"
 *                           category:
 *                             type: object
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: "6863d1d9f94e880960616e38"
 *                               title:
 *                                 type: string
 *                                 example: "breathing"
 *                               createdAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               updatedAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               __v:
 *                                 type: integer
 *                                 example: 0
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 breakfastTitle:
 *                                   type: string
 *                                   example: "Oats and eggs"
 *                                 mealType:
 *                                   type: string
 *                                   example: "breakfast"
 *                                 carbs:
 *                                   type: integer
 *                                   example: 44
 *                                 protein:
 *                                   type: integer
 *                                   example: 55
 *                                 fats:
 *                                   type: integer
 *                                   example: 12
 *                                 calories:
 *                                   type: integer
 *                                   example: 433
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "09:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "16:00:00"
 *                                 _id:
 *                                   type: string
 *                                   example: "6863feb5182f03a90c60ad48"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           __v:
 *                             type: integer
 *                             example: 0
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         totalCount:
 *                           type: integer
 *                           example: 24
 *                         totalPages:
 *                           type: integer
 *                           example: 3
 *                         currentPage:
 *                           type: integer
 *                           example: 1
 *                         pageSize:
 *                           type: integer
 *                           example: 10
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_ALL_DIETS, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getAllDiets(req, res);
});

/**
 * @swagger
 * /diet/join-diet:
 *   put:
 *     summary: Join a diet
 *     tags:
 *       - Diets
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               dietId:
 *                 type: string
 *                 example: "64f865b9f8a7ab0012345678"
 *             required:
 *               - dietId
 *     responses:
 *       200:
 *         description: Diet joined successfully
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
 *                   example: Diet joined successfully
 *                 diet:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: "64f865b9f8a7ab0012345678"
 *                     title:
 *                       type: string
 *                       example: "Keto Beginner Diet"
 *                     description:
 *                       type: string
 *                       example: A simple 5-day keto-friendly plan
 *                     category:
 *                       type: string
 *                       example: "64f865b9f8a7ab0012345678"
 *                     calories:
 *                       type: integer
 *                       example: 1500
 *                     duration:
 *                       type: integer
 *                       example: 5
 *                     progress:
 *                       type: integer
 *                       example: 0
 *                     status:
 *                       type: string
 *                       example: pending
 *                     dailyMealBreakdown:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           breakfastTitle:
 *                             type: string
 *                             example: "Avocado toast"
 *                           mealType:
 *                             type: string
 *                             example: "breakfast"
 *                           carbs:
 *                             type: integer
 *                             example: 30
 *                           protein:
 *                             type: integer
 *                             example: 20
 *                           fats:
 *                             type: integer
 *                             example: 25
 *                           calories:
 *                             type: integer
 *                             example: 400
 *                           recommendedTime:
 *                             type: string
 *                             example: "09:00:00"
 *                           missedBy:
 *                             type: string
 *                             example: "16:00:00"
 *                           day:
 *                             type: string
 *                             example: "July 5"
 *                           status:
 *                             type: string
 *                             example: pending
 *       400:
 *         description: Validation error or already joined
 *       404:
 *         description: Diet not found
 *       500:
 *         description: Internal server error
 */
router.put(ROUTE_JOIN_DIET, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.joinDiet(req, res);
});

/**
 * @swagger
 * /diet/diet-task:
 *   put:
 *     summary: Mark a diet task as completed or missed
 *     description: Mark a specific meal task in a user's diet plan as either completed or missed. Updates the user's progress and potentially completes the entire diet.
 *     tags:
 *       - Diets
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dietId
 *               - dietTaskId
 *               - status
 *             properties:
 *               dietId:
 *                 type: string
 *                 description: ID of the diet plan the task belongs to
 *                 example: "64f123abc456def7890123"
 *               dietTaskId:
 *                 type: string
 *                 description: ID of the specific meal task to update
 *                 example: "64f456abc123def7890456"
 *               status:
 *                 type: string
 *                 enum: [completed, missed]
 *                 description: Status to mark the task with
 *                 example: "completed"
 *     responses:
 *       200:
 *         description: Task status updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: "Task marked as completed"
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: object
 *       404:
 *         description: Diet or task not found
 *       500:
 *         description: Internal server error
 */
router.put(ROUTE_DIET_TASK, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.markDietTask(req, res);
});

/**
 * @swagger
 * /diet/get-diet/{dietId}:
 *   get:
 *     summary: Get diet
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: path
 *         name: dietId
 *         required: true
 *         description: ID of the diet to retrieve
 *         schema:
 *           type: string
 *         example: "6863feb5182f03a90c60ad47"
 *     responses:
 *       200:
 *         description: diet returned successfully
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
 *                         image:
 *                           type: object
 *                           properties:
 *                             imageUrl:
 *                               type: string
 *                               example: "image_url"
 *                             publicId:
 *                               type: string
 *                               example: "public_id"
 *                         _id:
 *                           type: string
 *                           example: "6863feb5182f03a90c60ad47"
 *                         title:
 *                           type: string
 *                           example: "third diet"
 *                         description:
 *                           type: string
 *                           example: "third diet description"
 *                         category:
 *                           type: object
 *                           properties:
 *                             _id:
 *                               type: string
 *                               example: "6863d1d9f94e880960616e38"
 *                             title:
 *                               type: string
 *                               example: "breathing"
 *                             createdAt:
 *                               type: string
 *                               format: date-time
 *                               example: "2025-07-01T12:17:29.709Z"
 *                             updatedAt:
 *                               type: string
 *                               format: date-time
 *                               example: "2025-07-01T12:17:29.709Z"
 *                             __v:
 *                               type: integer
 *                               example: 0
 *                         calories:
 *                           type: integer
 *                           example: 54
 *                         tags:
 *                           type: array
 *                           items:
 *                             type: string
 *                           example: ["here", "there"]
 *                         duration:
 *                           type: integer
 *                           example: 5
 *                         dailyMealBreakdown:
 *                           type: array
 *                           items:
 *                             type: object
 *                             properties:
 *                               dayLabel:
 *                                 type: string
 *                                 example: "Day 1"
 *                               meals:
 *                                 type: array
 *                                 items:
 *                                   type: object
 *                                   properties:
 *                                     mealTitle:
 *                                       type: string
 *                                       example: "breakfastTitle"
 *                                     mealType:
 *                                       type: string
 *                                       example: "breakfast"
 *                                     carbs:
 *                                       type: integer
 *                                       example: 44
 *                                     protein:
 *                                       type: integer
 *                                       example: 55
 *                                     fats:
 *                                       type: integer
 *                                       example: 122
 *                                     calories:
 *                                       type: integer
 *                                       example: 433
 *                                     recommendedTime:
 *                                       type: string
 *                                       example: "09:00:00"
 *                                     missedBy:
 *                                       type: string
 *                                       example: "16:00:00"
 *                                     status:
 *                                       type: string
 *                                       example: "in-progress"
 *                                     _id:
 *                                       type: string
 *                                       example: "6863feb5182f03a90c60ad48"
 *                         createdAt:
 *                           type: string
 *                           format: date-time
 *                           example: "2025-07-01T15:28:53.228Z"
 *                         updatedAt:
 *                           type: string
 *                           format: date-time
 *                           example: "2025-07-01T15:28:53.228Z"
 *                         __v:
 *                           type: integer
 *                           example: 0
 *                         usersOnDietCount:
 *                           type: integer
 *                           example: 15
 *                         numberOfRatings:
 *                           type: integer
 *                           example: 42
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_DIET + "/:id", [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getDiet(req, res);
});

/**
 * @swagger
 * /diet/get-diet-action/{id}:
 *   get:
 *     summary: Get the user's diet action for a specific diet plan
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID of the diet to retrieve the action for
 *         schema:
 *           type: string
 *         example: "64e9b7e5f14a3b1234567890"
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Diet action fetched successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: "64e9b7e5f14a3b1234567890"
 *                     dietId:
 *                       type: object
 *                       properties:
 *                         _id:
 *                           type: string
 *                         title:
 *                           type: string
 *                         description:
 *                           type: string
 *                         category:
 *                           type: string
 *                         calories:
 *                           type: number
 *                         tags:
 *                           type: array
 *                           items:
 *                             type: string
 *                         duration:
 *                           type: number
 *                         image:
 *                           type: object
 *                           properties:
 *                             imageUrl:
 *                               type: string
 *                             publicId:
 *                               type: string
 *                         status:
 *                           type: string
 *                           enum: [active, inactive]
 *                         recommended:
 *                           type: string
 *                           enum: [YES, NO]
 *                     userId:
 *                       type: string
 *                       example: "64e5b4f1a2c3d45678901234"
 *                     progress:
 *                       type: number
 *                       example: 50
 *                     status:
 *                       type: string
 *                       enum: [completed, in-progress]
 *                       example: in-progress
 *                     startDate:
 *                       type: string
 *                       format: date
 *                       example: "2025-07-01"
 *                     endDate:
 *                       type: string
 *                       format: date
 *                       example: "2025-07-07"
 *                     dailyMealBreakdown:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           dayLabel:
 *                             type: string
 *                             example: "Day 1"
 *                           meals:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 mealTitle:
 *                                   type: string
 *                                   example: "Avocado Toast"
 *                                 carbs:
 *                                   type: number
 *                                   example: 30
 *                                 protein:
 *                                   type: number
 *                                   example: 10
 *                                 fats:
 *                                   type: number
 *                                   example: 15
 *                                 calories:
 *                                   type: number
 *                                   example: 350
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "08:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "09:30:00"
 *                                 mealType:
 *                                   type: string
 *                                   enum: [breakfast, lunch, dinner, snack]
 *                                 status:
 *                                   type: string
 *                                   enum: [completed, in-progress, missed]
 *                                   example: in-progress
 *       404:
 *         description: Diet action not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: Diet action not found
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_DIET_ACTION + "/:id", [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getDietAction(req, res);
});

/**
 * @swagger
 * /diet/update-diet/{id}:
 *   put:
 *     summary: Update a diet by ID
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID of the diet to update
 *         schema:
 *           type: string
 *         example: "6863feb5182f03a90c60ad47"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               message:
 *                 type: string
 *                 example: "Diet updated successfully"
 *     responses:
 *       200:
 *         description: Diet updated successfully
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
 *                   example: Diet updated successfully
 *       400:
 *         description: Invalid input data
 *       404:
 *         description: Diet not found
 *       500:
 *         description: Server error
 */
router.put(ROUTE_UPDATE_DIET + "/:id", [adminAuth], (req, res) => {
  const dietController = new DietController();
  return dietController.updateDiet(req, res);
});

/**
 * @swagger
 * /diet/delete-diet/{id}:
 *   delete:
 *     summary: Delete a diet by ID
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: ID of the diet to delete
 *         schema:
 *           type: string
 *         example: "6863feb5182f03a90c60ad47"
 *     responses:
 *       200:
 *         description: Diet deleted successfully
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
 *                   example: Diet deleted successfully
 *       404:
 *         description: Diet not found
 *       500:
 *         description: Server error
 */
router.delete(ROUTE_DELETE_DIET + "/:id", [adminAuth], (req, res) => {
  const dietController = new DietController();
  return dietController.deleteDiet(req, res);
});

/**
 * @swagger
 * /diet/reset-diet-action:
 *   put:
 *     summary: Stop a diet plan and clear the user's progress
 *     description: >
 *       Removes the user's record for this plan (every copy), so it is exactly as if they never
 *       started it: it leaves active diets, meals can't be marked, and GET /diet/get-diet-action/{id}
 *       answers 400 "not found" (the app shows the plan as not started). Starting again with
 *       join-diet creates a fresh plan from today.
 *     tags:
 *       - Diets
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               dietId:
 *                 type: string
 *                 example: "64f865b9f8a7ab0012345678"
 *             required:
 *               - dietId
 *     responses:
 *       200:
 *         description: Diet progress reset successfully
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
 *                   example: Diet progress reset successfully
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: dietId is required
 *       404:
 *         description: Not returned — "You have not joined this diet" comes back as 400
 *       500:
 *         description: Internal server error
 */
router.put(ROUTE_RESET_DIET_ACTION, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.resetDietAction(req, res);
});

/**
 * @swagger
 * /diet/recommended-diets:
 *   get:
 *     summary: Get all recommended diets
 *     tags:
 *       - Diets
 *     responses:
 *       200:
 *         description: List of recommended diets returned successfully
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
 *                     diets:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: "6863feb5182f03a90c60ad47"
 *                           title:
 *                             type: string
 *                             example: "third diet"
 *                           description:
 *                             type: string
 *                             example: "third diet description"
 *                           calories:
 *                             type: integer
 *                             example: 54
 *                           duration:
 *                             type: integer
 *                             example: 5
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: ["here", "there"]
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/image.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "public_id"
 *                           category:
 *                             type: object
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: "6863d1d9f94e880960616e38"
 *                               title:
 *                                 type: string
 *                                 example: "breathing"
 *                               createdAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               updatedAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               __v:
 *                                 type: integer
 *                                 example: 0
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 breakfastTitle:
 *                                   type: string
 *                                   example: "Oats and eggs"
 *                                 mealType:
 *                                   type: string
 *                                   example: "breakfast"
 *                                 carbs:
 *                                   type: integer
 *                                   example: 44
 *                                 protein:
 *                                   type: integer
 *                                   example: 55
 *                                 fats:
 *                                   type: integer
 *                                   example: 12
 *                                 calories:
 *                                   type: integer
 *                                   example: 433
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "09:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "16:00:00"
 *                                 _id:
 *                                   type: string
 *                                   example: "6863feb5182f03a90c60ad48"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           __v:
 *                             type: integer
 *                             example: 0
 *       500:
 *         description: Server error
 */
router.get(ROUTE_RECOMMENDED_DIETS, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.recommendedDiets(req, res);
});

/**
 * @swagger
 * /diet/active-diets:
 *   get:
 *     summary: Get all active diets
 *     tags:
 *       - Diets
 *     responses:
 *       200:
 *         description: List of active diets returned successfully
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
 *                     diets:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: "6863feb5182f03a90c60ad47"
 *                           title:
 *                             type: string
 *                             example: "third diet"
 *                           description:
 *                             type: string
 *                             example: "third diet description"
 *                           calories:
 *                             type: integer
 *                             example: 54
 *                           duration:
 *                             type: integer
 *                             example: 5
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: ["here", "there"]
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/image.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "public_id"
 *                           category:
 *                             type: object
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: "6863d1d9f94e880960616e38"
 *                               title:
 *                                 type: string
 *                                 example: "breathing"
 *                               createdAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               updatedAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               __v:
 *                                 type: integer
 *                                 example: 0
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 breakfastTitle:
 *                                   type: string
 *                                   example: "Oats and eggs"
 *                                 mealType:
 *                                   type: string
 *                                   example: "breakfast"
 *                                 carbs:
 *                                   type: integer
 *                                   example: 44
 *                                 protein:
 *                                   type: integer
 *                                   example: 55
 *                                 fats:
 *                                   type: integer
 *                                   example: 12
 *                                 calories:
 *                                   type: integer
 *                                   example: 433
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "09:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "16:00:00"
 *                                 _id:
 *                                   type: string
 *                                   example: "6863feb5182f03a90c60ad48"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           __v:
 *                             type: integer
 *                             example: 0
 *       500:
 *         description: Server error
 */
router.get(ROUTE_ACTIVE_DIETS, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.activeDiets(req, res);
});

/**
 * @swagger
 * /diet/popular-diet-plans:
 *   get:
 *     summary: Get top 5 most popular diet plans
 *     tags:
 *       - Diets
 *     responses:
 *       200:
 *         description: List of top 5 popular diet plans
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
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           dietId:
 *                             type: string
 *                             example: "64faed382923a6e8124b778a"
 *                           userCount:
 *                             type: number
 *                             example: 152
 *                           title:
 *                             type: string
 *                             example: "High Protein Weight Loss Plan"
 *                           description:
 *                             type: string
 *                             example: "A 30-day meal plan designed for fat loss with high protein meals."
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/diet.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "dietImage123"
 *                           category:
 *                             type: string
 *                             example: "64bfd5123acde23489abcdef"
 *                           calories:
 *                             type: number
 *                             example: 1800
 *                           duration:
 *                             type: number
 *                             example: 30
 *                           level:
 *                             type: string
 *                             enum: [beginner, intermediate, advanced]
 *                             example: beginner
 *                           recommended:
 *                             type: string
 *                             enum: [YES, NO]
 *                             example: YES
 *                           meals:
 *                             type: array
 *                             description: Sample meals in the plan
 *                             items:
 *                               type: object
 *                               properties:
 *                                 mealTitle:
 *                                   type: string
 *                                   example: "Grilled Chicken Salad"
 *                                 carbs:
 *                                   type: number
 *                                   example: 20
 *                                 protein:
 *                                   type: number
 *                                   example: 35
 *                                 fats:
 *                                   type: number
 *                                   example: 10
 *                                 calories:
 *                                   type: number
 *                                   example: 350
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "12:00 PM"
 *                           averageRating:
 *                             type: number
 *                             example: 4.5
 *                           totalRatings:
 *                             type: number
 *                             example: 80
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-08-10T14:20:00.000Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-08-20T11:45:00.000Z"
 *       500:
 *         description: Server error
 */
router.get(ROUTE_POPULAR_DIET_PLANS, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.popularDietPlans(req, res);
});

/**
 * @swagger
 * /diet/get-diet-categories:
 *   get:
 *     summary: Get all diet categories
 *     description: Retrieve a list of all available diet categories.
 *     tags:
 *       - Diets
 *     responses:
 *       200:
 *         description: A list of diet categories
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   _id:
 *                     type: string
 *                     example: 64d21b5b2a4f8b35c4fabcde
 *                   title:
 *                     type: string
 *                     example: Vegetarian
 *                   createdAt:
 *                     type: string
 *                     format: date-time
 *                     example: 2025-07-21T12:34:56.789Z
 *                   updatedAt:
 *                     type: string
 *                     format: date-time
 *                     example: 2025-07-21T12:34:56.789Z
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_DIET_CATEGORIES, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getDietCategories(req, res);
});

/**
 * @swagger
 * /diet/search-diet-title:
 *   get:
 *     summary: Search diets by title
 *     description: Retrieve a list of diets that match the given title (case-insensitive).
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: query
 *         name: title
 *         schema:
 *           type: string
 *         required: true
 *         description: Title or part of the diet title to search
*     responses:
 *       200:
 *         description: List of diets returned successfully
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
 *                     diets:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: "6863feb5182f03a90c60ad47"
 *                           title:
 *                             type: string
 *                             example: "third diet"
 *                           description:
 *                             type: string
 *                             example: "third diet description"
 *                           calories:
 *                             type: integer
 *                             example: 54
 *                           duration:
 *                             type: integer
 *                             example: 5
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: ["here", "there"]
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/image.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "public_id"
 *                           category:
 *                             type: object
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: "6863d1d9f94e880960616e38"
 *                               title:
 *                                 type: string
 *                                 example: "breathing"
 *                               createdAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               updatedAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               __v:
 *                                 type: integer
 *                                 example: 0
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 breakfastTitle:
 *                                   type: string
 *                                   example: "Oats and eggs"
 *                                 mealType:
 *                                   type: string
 *                                   example: "breakfast"
 *                                 carbs:
 *                                   type: integer
 *                                   example: 44
 *                                 protein:
 *                                   type: integer
 *                                   example: 55
 *                                 fats:
 *                                   type: integer
 *                                   example: 12
 *                                 calories:
 *                                   type: integer
 *                                   example: 433
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "09:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "16:00:00"
 *                                 _id:
 *                                   type: string
 *                                   example: "6863feb5182f03a90c60ad48"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           __v:
 *                             type: integer
 *                             example: 0
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         totalCount:
 *                           type: integer
 *                           example: 24
 *                         totalPages:
 *                           type: integer
 *                           example: 3
 *                         currentPage:
 *                           type: integer
 *                           example: 1
 *                         pageSize:
 *                           type: integer
 *                           example: 10
 *       500:
 *         description: Server error
 */
router.get(ROUTE_SEARCH_DIET_TITLE, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.searchDietByTitle(req, res);
});

/**
 * @swagger
 * /diet/search-diet-by-category/{id}:
 *   get:
 *     summary: Search diets by category
 *     description: Retrieve a list of diets that match the given category (case-insensitive).
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: params
 *         name: id
 *         schema:
 *           type: string
 *         required: true
 *         description: Id category or part of the diet category id to search
*     responses:
 *       200:
 *         description: List of diets returned successfully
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
 *                     diets:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: "6863feb5182f03a90c60ad47"
 *                           title:
 *                             type: string
 *                             example: "third diet"
 *                           description:
 *                             type: string
 *                             example: "third diet description"
 *                           calories:
 *                             type: integer
 *                             example: 54
 *                           duration:
 *                             type: integer
 *                             example: 5
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: ["here", "there"]
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/image.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "public_id"
 *                           category:
 *                             type: object
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: "6863d1d9f94e880960616e38"
 *                               title:
 *                                 type: string
 *                                 example: "breathing"
 *                               createdAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               updatedAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               __v:
 *                                 type: integer
 *                                 example: 0
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 breakfastTitle:
 *                                   type: string
 *                                   example: "Oats and eggs"
 *                                 mealType:
 *                                   type: string
 *                                   example: "breakfast"
 *                                 carbs:
 *                                   type: integer
 *                                   example: 44
 *                                 protein:
 *                                   type: integer
 *                                   example: 55
 *                                 fats:
 *                                   type: integer
 *                                   example: 12
 *                                 calories:
 *                                   type: integer
 *                                   example: 433
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "09:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "16:00:00"
 *                                 _id:
 *                                   type: string
 *                                   example: "6863feb5182f03a90c60ad48"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           __v:
 *                             type: integer
 *                             example: 0
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         totalCount:
 *                           type: integer
 *                           example: 24
 *                         totalPages:
 *                           type: integer
 *                           example: 3
 *                         currentPage:
 *                           type: integer
 *                           example: 1
 *                         pageSize:
 *                           type: integer
 *                           example: 10
 *       500:
 *         description: Server error
 */
router.get(ROUTE_SEARCH_DIET_BY_CATEGORY+"/:id", [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getDietByCategory(req, res);
});

/**
 * @swagger
 * /diet/get-completed-diet-plans:
 *   get:
 *     summary: Get all completed diets (paginated)
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: User id
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number (default is 1)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page (default is 10)
 *     responses:
 *       200:
 *         description: List of diets returned successfully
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
 *                     diets:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: "6863feb5182f03a90c60ad47"
 *                           title:
 *                             type: string
 *                             example: "third diet"
 *                           description:
 *                             type: string
 *                             example: "third diet description"
 *                           calories:
 *                             type: integer
 *                             example: 54
 *                           status:
 *                             type: string
 *                             example: "completed"
 *                           duration:
 *                             type: integer
 *                             example: 5
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: ["here", "there"]
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/image.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "public_id"
 *                           category:
 *                             type: object
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: "6863d1d9f94e880960616e38"
 *                               title:
 *                                 type: string
 *                                 example: "breathing"
 *                               createdAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               updatedAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               __v:
 *                                 type: integer
 *                                 example: 0
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 breakfastTitle:
 *                                   type: string
 *                                   example: "Oats and eggs"
 *                                 mealType:
 *                                   type: string
 *                                   example: "breakfast"
 *                                 carbs:
 *                                   type: integer
 *                                   example: 44
 *                                 protein:
 *                                   type: integer
 *                                   example: 55
 *                                 fats:
 *                                   type: integer
 *                                   example: 12
 *                                 calories:
 *                                   type: integer
 *                                   example: 433
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "09:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "16:00:00"
 *                                 _id:
 *                                   type: string
 *                                   example: "6863feb5182f03a90c60ad48"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           __v:
 *                             type: integer
 *                             example: 0
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         totalCount:
 *                           type: integer
 *                           example: 24
 *                         totalPages:
 *                           type: integer
 *                           example: 3
 *                         currentPage:
 *                           type: integer
 *                           example: 1
 *                         pageSize:
 *                           type: integer
 *                           example: 10
 *       500:
 *         description: Server error
 */
router.get(ROUTE_GET_COMPLETED_DIET_PLANS, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getCompletedPlans(req, res);
});
/**
 * @swagger
 * /diet/total-completed-diet-plans:
 *   get:
 *     summary: Get all completed diets
 *     tags:
 *       - Diets
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *         description: Page number (default is 1)
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of items per page (default is 10)
 *     responses:
 *       200:
 *         description: List of diets returned successfully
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
 *                     diets:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: "6863feb5182f03a90c60ad47"
 *                           title:
 *                             type: string
 *                             example: "third diet"
 *                           description:
 *                             type: string
 *                             example: "third diet description"
 *                           calories:
 *                             type: integer
 *                             example: 54
 *                           status:
 *                             type: string
 *                             example: "completed"
 *                           duration:
 *                             type: integer
 *                             example: 5
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: ["here", "there"]
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: "https://example.com/image.jpg"
 *                               publicId:
 *                                 type: string
 *                                 example: "public_id"
 *                           category:
 *                             type: object
 *                             properties:
 *                               _id:
 *                                 type: string
 *                                 example: "6863d1d9f94e880960616e38"
 *                               title:
 *                                 type: string
 *                                 example: "breathing"
 *                               createdAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               updatedAt:
 *                                 type: string
 *                                 format: date-time
 *                                 example: "2025-07-01T12:17:29.709Z"
 *                               __v:
 *                                 type: integer
 *                                 example: 0
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 breakfastTitle:
 *                                   type: string
 *                                   example: "Oats and eggs"
 *                                 mealType:
 *                                   type: string
 *                                   example: "breakfast"
 *                                 carbs:
 *                                   type: integer
 *                                   example: 44
 *                                 protein:
 *                                   type: integer
 *                                   example: 55
 *                                 fats:
 *                                   type: integer
 *                                   example: 12
 *                                 calories:
 *                                   type: integer
 *                                   example: 433
 *                                 recommendedTime:
 *                                   type: string
 *                                   example: "09:00:00"
 *                                 missedBy:
 *                                   type: string
 *                                   example: "16:00:00"
 *                                 _id:
 *                                   type: string
 *                                   example: "6863feb5182f03a90c60ad48"
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                             example: "2025-07-01T15:28:53.228Z"
 *                           __v:
 *                             type: integer
 *                             example: 0
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         totalCount:
 *                           type: integer
 *                           example: 24
 *                         totalPages:
 *                           type: integer
 *                           example: 3
 *                         currentPage:
 *                           type: integer
 *                           example: 1
 *                         pageSize:
 *                           type: integer
 *                           example: 10
 *       500:
 *         description: Server error
 */
router.get(ROUTE_TOTAL_COMPLETED_DIET_PLANS, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getTotalCompletedPlans(req, res);
});

/**
 * @swagger
 * /diet/get-diet-plan-meals/{dietId}:
 *   get:
 *     summary: Get daily meal breakdown for a specific diet
 *     tags:
 *       - Diets
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: dietId
 *         required: true
 *         schema:
 *           type: string
 *         description: ID of the diet to fetch daily breakdown for
 *     responses:
 *       200:
 *         description: Successfully retrieved daily meal breakdown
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
 *                     dailyMealBreakdown:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           breakfastTitle:
 *                             type: string
 *                             example: "Oats with banana"
 *                           carbs:
 *                             type: number
 *                             example: 30
 *                           protein:
 *                             type: number
 *                             example: 15
 *                           fats:
 *                             type: number
 *                             example: 10
 *                           calories:
 *                             type: number
 *                             example: 300
 *                           recommendedTime:
 *                             type: string
 *                             example: "08:00:00"
 *                           missedBy:
 *                             type: string
 *                             example: "10:00:00"
 *                           mealType:
 *                             type: string
 *                             enum: [breakfast, lunch, dinner]
 *                             example: "breakfast"
 *                           status:
 *                             type: string
 *                             enum: [completed, in-progress, missed]
 *                             example: "in-progress"
 *                           day:
 *                             type: string
 *                             example: "Monday"
 *       404:
 *         description: Diet action not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: Diet action not found for this user
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: false
 *                 error:
 *                   type: string
 *                   example: Server error while retrieving meal breakdown
 */
router.get(ROUTE_GET_DIET_PLAN_MEALS+"/:id", [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getDietMeals(req, res);
});

/**
 * @swagger
 * /diet/rate-diet-plan:
 *   post:
 *     summary: Rate a diet plan and optionally leave a review
 *     tags:
 *       - Diets
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dietId
 *               - rating
 *             properties:
 *               dietId:
 *                 type: string
 *                 description: The ID of the diet to rate
 *               rating:
 *                 type: number
 *                 minimum: 1
 *                 maximum: 5
 *                 example: 4
 *               review:
 *                 type: string
 *                 example: "Great plan! Helped me stay on track."
 *     responses:
 *       200:
 *         description: Diet rated successfully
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
 *                   example: Diet rated successfully
 *       400:
 *         description: Bad input (e.g., already rated)
 *       404:
 *         description: Diet not found
 *       500:
 *         description: Server error
 */
router.post(ROUTE_RATE_DIET_PLAN, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.rateDietPlan(req, res);
});

/**
 * @swagger
 * /diet/create-coach-recommend-diet:
 *   post:
 *     summary: Coach recommends a diet plan to a user
 *     tags:
 *       - Diets
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - dietId
 *               - userId
 *             properties:
 *               dietId:
 *                 type: string
 *                 description: The ID of the diet plan being recommended
 *                 example: 64fa12b8a4b7c91234567890
 *               userId:
 *                 type: string
 *                 description: The ID of the user receiving the recommendation
 *                 example: 64fa12b8a4b7c91234567891
 *     responses:
 *       200:
 *         description: Diet recommendation created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 64fa12b8a4b7c91234567892
 *                     coachId:
 *                       type: string
 *                       example: 64fa12b8a4b7c91234567893
 *                     userId:
 *                       type: string
 *                       example: 64fa12b8a4b7c91234567891
 *                     dietId:
 *                       type: string
 *                       example: 64fa12b8a4b7c91234567890
 *                     type:
 *                       type: string
 *                       example: diet
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *       400:
 *         description: Validation error or bad request
 *       404:
 *         description: User or diet not found
 *       500:
 *         description: Server error
 */
router.post(ROUTE_CREATE_COACH_RECOMMEND_DIET, [coachAuth], (req, res) => {
  const dietController = new DietController();
  return dietController.coachRecommendDiet(req, res);
});

/**
 * @swagger
 * /diet/coach-recommended-diets:
 *   get:
 *     summary: Get all diet recommendations for the logged-in user
 *     tags:
 *       - Diets
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: coachId
 *         required: false
 *         schema:
 *           type: string
 *         description: Filter diet recommendations by coach ID
 *     responses:
 *       200:
 *         description: List of diet recommendations
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         example: 64fa12b8a4b7c91234567892
 *                       coachId:
 *                         type: string
 *                         example: 64fa12b8a4b7c91234567893
 *                       userId:
 *                         type: string
 *                         example: 64fa12b8a4b7c91234567891
 *                       dietId:
 *                         type: object
 *                         properties:
 *                           _id:
 *                             type: string
 *                             example: 64fa12b8a4b7c91234567890
 *                           title:
 *                             type: string
 *                             example: Keto Diet Plan
 *                           description:
 *                             type: string
 *                             example: Low carb, high fat diet plan
 *                           status:
 *                             type: string
 *                             enum: [active, inactive]
 *                             example: active
 *                           recommended:
 *                             type: string
 *                             enum: [YES, NO]
 *                             example: YES
 *                           image:
 *                             type: object
 *                             properties:
 *                               imageUrl:
 *                                 type: string
 *                                 example: https://cdn.example.com/diets/keto.png
 *                               publicId:
 *                                 type: string
 *                                 example: diets/keto
 *                           category:
 *                             type: string
 *                             example: 64fa12b8a4b7c91230000001
 *                           calories:
 *                             type: number
 *                             example: 1800
 *                           tags:
 *                             type: array
 *                             items:
 *                               type: string
 *                             example: [keto, weight-loss]
 *                           duration:
 *                             type: number
 *                             example: 30
 *                           dailyMealBreakdown:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 dayLabel:
 *                                   type: string
 *                                   example: Day 1
 *                                 meals:
 *                                   type: array
 *                                   items:
 *                                     type: object
 *                                     properties:
 *                                       mealTitle:
 *                                         type: string
 *                                         example: Breakfast
 *                                       carbs:
 *                                         type: number
 *                                         example: 20
 *                                       protein:
 *                                         type: number
 *                                         example: 30
 *                                       fats:
 *                                         type: number
 *                                         example: 40
 *                                       calories:
 *                                         type: number
 *                                         example: 500
 *                                       recommendedTime:
 *                                         type: string
 *                                         example: 08:00 AM
 *                                       missedBy:
 *                                         type: string
 *                                         example: 30 minutes
 *                                       mealType:
 *                                         type: string
 *                                         enum: [breakfast, lunch, dinner, snack]
 *                                         example: breakfast
 *                                       status:
 *                                         type: string
 *                                         enum: [completed, in-progress, missed, not-started]
 *                                         example: in-progress
 *                           ratings:
 *                             type: array
 *                             items:
 *                               type: object
 *                               properties:
 *                                 userId:
 *                                   type: string
 *                                   example: 64fa12b8a4b7c91239999999
 *                                 rating:
 *                                   type: number
 *                                   example: 5
 *                                 review:
 *                                   type: string
 *                                   example: Very effective diet
 *                                 createdAt:
 *                                   type: string
 *                                   format: date-time
 *                           averageRating:
 *                             type: number
 *                             example: 4.6
 *                           totalRatings:
 *                             type: number
 *                             example: 120
 *                           createdAt:
 *                             type: string
 *                             format: date-time
 *                           updatedAt:
 *                             type: string
 *                             format: date-time
 *                       type:
 *                         type: string
 *                         example: diet
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *       404:
 *         description: User not found
 *       500:
 *         description: Server error
 */
router.get(ROUTE_COACH_RECOMMENDED_DIETS, [auth], (req, res) => {
  const dietController = new DietController();
  return dietController.getCoachRecommendDiet(req, res);
});

module.exports = router;
