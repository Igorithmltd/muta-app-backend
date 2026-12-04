const BaseController = require("./base");
const CoachService = require("../services/coach.service");
const GiftService = require("../services/gift.service");
const InsightsService = require("../services/insights.service");
const UserService = require("../services/user.service");

const handle = (fn) => async (req, res) => {
  try {
    const result = await fn(req);
    if (!result.success) return BaseController.sendFailedResponse(res, result.data);
    return BaseController.sendSuccessResponse(res, result.data);
  } catch (error) {
    console.error("Controller error:", error);
    return BaseController.sendFailedResponse(res, {
      error: "Something went wrong. Please try again later",
      statusCode: 500,
    });
  }
};

module.exports = {
  // coach
  updateSpecialties: handle((req) => new CoachService().updateSpecialties(req)),
  inactiveClients: handle((req) => new CoachService().inactiveClients(req)),
  // premium user <-> coaches
  myCoaches: handle((req) => new CoachService().myCoaches(req)),
  addCoach: handle((req) => new CoachService().addCoach(req)),
  removeCoach: handle((req) => new CoachService().removeCoach(req)),
  // gifts
  giftOverview: handle((req) => new GiftService().giftOverview(req)),
  // insights / steps
  quickStats: handle((req) => new InsightsService().quickStats(req)),
  logSteps: handle((req) => new InsightsService().logSteps(req)),
  getSteps: handle((req) => new InsightsService().getSteps(req)),
  // admin 2FA
  verifyAdmin2FA: handle((req) => new UserService().verifyAdmin2FA(req)),
  resendAdmin2FA: handle((req) => new UserService().resendAdmin2FA(req)),
};
