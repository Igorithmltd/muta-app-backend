const AdminService = require("../services/admin.service");
const OrderService = require("../services/order.service");
const ChatService = require("../services/chat.service");
const BaseController = require("./base");

/** Small helper: run a service method and send the standard response. */
const handle = (fn) => async (req, res) => {
  try {
    const result = await fn(req);
    if (!result.success) return BaseController.sendFailedResponse(res, result.data);
    return BaseController.sendSuccessResponse(res, result.data);
  } catch (error) {
    console.error("Admin controller error:", error);
    return BaseController.sendFailedResponse(res, {
      error: "Something went wrong. Please try again later",
      statusCode: 500,
    });
  }
};

const admin = () => new AdminService();

class AdminController extends BaseController {}

AdminController.getMe = handle((req) => admin().getMe(req));

// admins (super admin)
AdminController.listAdmins = handle((req) => admin().listAdmins(req));
AdminController.createAdmin = handle((req) => admin().createAdmin(req));
AdminController.updateAdmin = handle((req) => admin().updateAdmin(req));
AdminController.deleteAdmin = handle((req) => admin().deleteAdmin(req));

// users
AdminController.listUsers = handle((req) => admin().listUsers(req));
AdminController.getUserDetails = handle((req) => admin().getUserDetails(req));
AdminController.updateUser = handle((req) => admin().updateUser(req));
AdminController.updateUserStatus = handle((req) => admin().updateUserStatus(req));
AdminController.deleteUser = handle((req) => admin().deleteUser(req));

// dashboard
AdminController.dashboardStats = handle(() => admin().dashboardStats());

// coaches
AdminController.listCoachApplications = handle((req) => admin().listCoachApplications(req));
AdminController.approveCoach = handle((req) => admin().setCoachVerification(req, "approve"));
AdminController.rejectCoach = handle((req) => admin().setCoachVerification(req, "reject"));
AdminController.revokeCoach = handle((req) => admin().setCoachVerification(req, "revoke"));

// orders
AdminController.listOrders = handle((req) => new OrderService().getAllOrders(req));
AdminController.getOrder = handle((req) => new OrderService().getOrderById(req));
AdminController.updateOrderStatus = handle((req) => new OrderService().updateOrderStatus(req));
AdminController.orderReviews = handle((req) => new OrderService().getOrderReviews(req));

// forum
AdminController.flaggedMessages = handle((req) => admin().listFlaggedMessages(req));
AdminController.flagMessage = handle((req) => new ChatService().flagMessage(req));
AdminController.deleteMessage = handle((req) => new ChatService().deleteMessage(req));

module.exports = AdminController;
