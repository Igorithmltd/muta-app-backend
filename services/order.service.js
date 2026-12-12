const axios = require("axios");
const CartModel = require("../models/cart.model");
const OrderModel = require("../models/order.model");
const validateData = require("../util/validate");
const BaseService = require("./base");
const UserModel = require("../models/user.model");
const mongoose = require("mongoose");
const moment = require("moment-timezone");
const { priceCart, calculateDelivery } = require("../util/orderPricing");
const { notifyUser } = require("../util/notify");

const APP_TIMEZONE = process.env.APP_TIMEZONE || "Africa/Lagos";
const CANCELLABLE_STATUSES = ["pending", "processing"];
// target status -> statuses it can be reached from
const ORDER_TRANSITIONS = {
  processing: ["pending"],
  shipped: ["pending", "processing"],
  delivered: ["processing", "shipped"],
  cancelled: ["pending", "processing"],
};

class OrderService extends BaseService {
  constructor() {
    super();
    this.axiosInstance = axios.create({
      baseURL: "https://api.paystack.co",
      headers: {
        Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
    });
  }
  async createOrder(req) {
    try {
      const userId = req.user.id;
      const post = req.body;

      const validateRule = {
        shippingAddress: "object|required",
        "shippingAddress.fullName": "string|required",
        "shippingAddress.phoneNumber": "string|required",
        "shippingAddress.address": "string|required",
        "shippingAddress.region": "string|required",
        "shippingAddress.city": "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
      };

      const validateResult = validateData(post, validateRule, validateMessage);
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const user = await UserModel.findById(userId);
      const orderId = post.orderId;

      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      let amountInKobo = 0;
      let order = null;

      if (!orderId) {
        const cart = await CartModel.findOne({ user: userId }).populate(
          "items.product"
        );
        if (!cart || cart.items.length === 0) {
          return BaseService.sendFailedResponse({ error: "Cart is empty" });
        }

        const pricing = priceCart(cart.items);

        order = await OrderModel.create({
          userId,
          paymentMethod: post.paymentMethod,
          items: pricing.lines,
          subtotal: pricing.subtotal,
          deliveryPrice: pricing.deliveryFee,
          vat: pricing.vat,
          serviceCharge: pricing.serviceCharge,
          totalAmount: pricing.totalAmount,
          shippingAddress: post.shippingAddress,
          statusHistory: [{ status: "pending", note: "Order placed" }],
        });
      } else {
        order = await OrderModel.findOne({ _id: orderId, userId });
        if (!order) {
          return BaseService.sendFailedResponse({
            error: "Order not found. Please try again later.",
          });
        }
        if (order.orderStatus === "cancelled") {
          return BaseService.sendFailedResponse({
            error: "This order has been cancelled",
          });
        }
        if (order.paymentStatus == "success") {
          return BaseService.sendSuccessResponse({
            message: "Payment has already been made for this order",
          });
        }
      }

      // Paystack expects kobo. (Previously re-payments of an existing order
      // were sent in Naira, i.e. 100x too small.)
      amountInKobo = Math.round(Number(order.totalAmount) * 100);

      if (amountInKobo < 1) {
        return BaseService.sendFailedResponse({ error: "This amount is invalid" });
      }

      const paymentData = await this.axiosInstance.post("/transaction/initialize", {
        email: user.email,
        amount: amountInKobo,
        channels: ["card"],
        metadata: {
          type: "order",
          orderId: order._id,
          cancel_action: "https://muta.fit/cancel"
        },
      });

      await CartModel.findOneAndUpdate({ user: userId }, { items: [] });

      return BaseService.sendSuccessResponse({
        message: "Order created successfully",
        order: order,
        paymentLink: paymentData.data,
      });
    } catch (error) {
      console.error("Create order error:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async getOrderPrice(req) {
    try {
      const userId = req.user.id;

      const user = await UserModel.findById(userId);
      if (!user) {
        return BaseService.sendFailedResponse({ error: "User not found" });
      }

      const cart = await CartModel.findOne({ user: userId }).populate(
        "items.product"
      );
      if (!cart || cart.items.length === 0) {
        return BaseService.sendSuccessResponse({
          message: {
            subtotal: 0,
            deliveryFee: 0,
            vat: 0,
            serviceCharge: 0,
            totalAmount: 0,
            breakdown: [],
          },
        });
      }

      const p = priceCart(cart.items);

      return BaseService.sendSuccessResponse({
        message: {
          // totalAmount keeps its old meaning (everything included)
          totalAmount: p.totalAmount,
          deliveryFee: p.deliveryFee,
          subtotal: p.subtotal,
          vat: p.vat,
          vatPercent: p.vatPercent,
          serviceCharge: p.serviceCharge,
          // Every component of the total, labelled, for the checkout screen
          breakdown: p.breakdown,
        },
      });
    } catch (error) {
      console.error("Get order price error:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async getUserOrders(req) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;
      const skip = (page - 1) * limit;

      const userId = req.user.id;
      const filter = { userId };
      const [orders, totalCount] = await Promise.all([
        OrderModel.find(filter)
          .sort("-createdAt")
          .populate("items.product")
          .skip(skip)
          .limit(limit),
        OrderModel.countDocuments(filter),
      ]);

      return BaseService.sendSuccessResponse({
        message: orders.map((o) => OrderService.withComputedFields(o)),
        data: {
          pagination: {
            total: totalCount,
            page: page,
            limit: limit,
            pages: Math.ceil(totalCount / limit),
          },
        },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
  async getOrderById(req) {
    try {
      const userId = req.user.id;
      const orderId = req.params.id || req.query.id;
      const filter = { _id: orderId };
      // Admins can open any order; users only their own
      if (req.user.userType !== "admin") filter.userId = userId;

      const order = await OrderModel.findOne(filter)
        .populate("items.product")
        .populate("userId", "firstName lastName email phoneNumber image");

      if (!order) {
        return BaseService.sendFailedResponse({ error: "Order not found" }, 404);
      }

      return BaseService.sendSuccessResponse({
        message: OrderService.withComputedFields(order),
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  /**
   * Admin order list with filters (#21):
   *   status, paymentStatus, from, to (ISO dates), fromTime/toTime (HH:mm),
   *   customer (user id), search (customer name / email / phone / order id),
   *   page, limit, sort (newest|oldest|amount_desc|amount_asc)
   */
  async getAllOrders(req) {
    try {
      const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
      const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
      const skip = (page - 1) * limit;
      const { status, paymentStatus, from, to, customer, search, sort } = req.query;

      const filter = {};
      if (status) filter.orderStatus = { $in: String(status).split(",") };
      if (paymentStatus) filter.paymentStatus = paymentStatus;
      if (customer && mongoose.isValidObjectId(customer)) filter.userId = customer;

      if (from || to) {
        filter.createdAt = {};
        if (from) {
          const d = new Date(from);
          if (!isNaN(d)) filter.createdAt.$gte = d;
        }
        if (to) {
          const d = new Date(to);
          // a bare date (YYYY-MM-DD) means "until the end of that day"
          if (!isNaN(d)) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(String(to))) d.setHours(23, 59, 59, 999);
            filter.createdAt.$lte = d;
          }
        }
        if (!Object.keys(filter.createdAt).length) delete filter.createdAt;
      }

      if (search && String(search).trim()) {
        const term = String(search).trim();
        const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        const users = await UserModel.find({
          $or: [
            { firstName: regex },
            { lastName: regex },
            { email: regex },
            { phoneNumber: regex },
          ],
        }).select("_id");
        const or = [
          { userId: { $in: users.map((u) => u._id) } },
          { "shippingAddress.fullName": regex },
          { "shippingAddress.phoneNumber": regex },
          { paymentReference: regex },
        ];
        if (mongoose.isValidObjectId(term)) or.push({ _id: term });
        filter.$or = or;
      }

      const sortMap = {
        newest: { createdAt: -1 },
        oldest: { createdAt: 1 },
        amount_desc: { totalAmount: -1 },
        amount_asc: { totalAmount: 1 },
      };

      let [orders, total] = await Promise.all([
        OrderModel.find(filter)
          .sort(sortMap[sort] || sortMap.newest)
          .skip(skip)
          .limit(limit)
          .populate("items.product")
          .populate("userId", "firstName lastName email phoneNumber image"),
        OrderModel.countDocuments(filter),
      ]);

      // Optional time-of-day window, e.g. fromTime=08:00&toTime=12:00
      const { fromTime, toTime } = req.query;
      if (fromTime || toTime) {
        const toMinutes = (t) => {
          const [h, m] = String(t).split(":").map(Number);
          return h * 60 + (m || 0);
        };
        const lo = fromTime ? toMinutes(fromTime) : 0;
        const hi = toTime ? toMinutes(toTime) : 24 * 60;
        orders = orders.filter((o) => {
          const local = moment(o.createdAt).tz(APP_TIMEZONE);
          const mins = local.hours() * 60 + local.minutes();
          return mins >= lo && mins <= hi;
        });
      }

      return BaseService.sendSuccessResponse({
        message: orders.map((o) => OrderService.withComputedFields(o)),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      console.error("getAllOrders error:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  /** User cancels their own order (#32). Allowed until it has been shipped. */
  async cancelOrder(req) {
    try {
      const userId = req.user.id;
      const orderId = req.params.id;
      const reason = req.body?.reason;
      if (!orderId) {
        return BaseService.sendFailedResponse({ error: "Order ID is required" });
      }
      const order = await OrderModel.findOne({ _id: orderId, userId: userId });

      if (!order) {
        return BaseService.sendFailedResponse({ error: "Order not found" });
      }
      if (order.orderStatus === "cancelled") {
        return BaseService.sendFailedResponse({ error: "Order is already cancelled" });
      }
      if (!CANCELLABLE_STATUSES.includes(order.orderStatus)) {
        return BaseService.sendFailedResponse({
          error: `This order has already been ${order.orderStatus} and can no longer be cancelled. Please contact support.`,
        });
      }

      order.orderStatus = "cancelled";
      order.cancelledAt = new Date();
      order.cancelReason = reason;
      order.cancelledBy = "user";
      if (order.paymentStatus === "success") order.refundStatus = "pending";
      order.statusHistory.push({
        status: "cancelled",
        changedBy: userId,
        note: reason || "Cancelled by customer",
      });
      await order.save();

      return BaseService.sendSuccessResponse({
        message:
          order.refundStatus === "pending"
            ? "Order cancelled. Your refund is being processed."
            : "Order cancelled successfully",
        order: OrderService.withComputedFields(order),
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  /**
   * Admin updates order status (#20).
   * Bug fixed: the order was looked up with `userId: <admin id>` so it was
   * never found, and the pending-state check rejected valid transitions.
   */
  async updateOrderStatus(req) {
    try {
      const adminId = req.user.id;
      const orderId = req.params.id;
      const { status, note } = req.body;

      if (!orderId) {
        return BaseService.sendFailedResponse({ error: "Order ID is required" });
      }
      if (!ORDER_TRANSITIONS[status]) {
        return BaseService.sendFailedResponse({
          error: `Invalid status. Use one of: ${Object.keys(ORDER_TRANSITIONS).join(", ")}`,
        });
      }

      const order = await OrderModel.findById(orderId);
      if (!order) {
        return BaseService.sendFailedResponse({ error: "Order not found" }, 404);
      }

      const current = order.orderStatus;
      if (current === status) {
        return BaseService.sendSuccessResponse({
          message: `Order is already ${status}`,
          order: OrderService.withComputedFields(order),
        });
      }
      const allowedFrom = Object.entries(ORDER_TRANSITIONS)
        .filter(([, from]) => from.includes(current))
        .map(([to]) => to);
      if (!allowedFrom.includes(status)) {
        return BaseService.sendFailedResponse({
          error: `Cannot change an order from "${current}" to "${status}"`,
        });
      }

      order.orderStatus = status;
      if (status === "cancelled") {
        order.cancelledAt = new Date();
        order.cancelledBy = "admin";
        order.cancelReason = note;
        if (order.paymentStatus === "success") order.refundStatus = "pending";
      }
      if (status === "delivered" && order.paymentMethod === "on-delivery") {
        order.paymentStatus = "success";
        order.paymentDate = order.paymentDate || new Date();
      }
      order.statusHistory.push({ status, changedBy: adminId, note });
      await order.save();

      const messages = {
        processing: "Your order is being processed.",
        shipped: "Good news! Your order has been shipped.",
        delivered: "Your order has been delivered. Please rate your order.",
        cancelled: "Your order has been cancelled.",
      };
      notifyUser(order.userId, {
        title: "Order update",
        body: messages[status] || `Your order is now ${status}.`,
        type: "order",
        data: { orderId: String(order._id), status },
      });

      return BaseService.sendSuccessResponse({
        message: "Order status updated successfully",
        order: OrderService.withComputedFields(order),
      });
    } catch (error) {
      console.error("updateOrderStatus error:", error);
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }

  /** User rates a delivered order (#23). */
  async rateOrder(req) {
    try {
      const userId = req.user.id;
      const orderId = req.params.id;
      const { rating, comment } = req.body;

      const validateResult = validateData(
        req.body,
        { rating: "integer|required|min:1|max:5", comment: "string" },
        { required: ":attribute is required" }
      );
      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const order = await OrderModel.findOne({ _id: orderId, userId });
      if (!order) return BaseService.sendFailedResponse({ error: "Order not found" });
      if (order.orderStatus !== "delivered") {
        return BaseService.sendFailedResponse({
          error: "You can only rate an order after it has been delivered",
        });
      }

      order.review = { user: userId, rating, comment, createdAt: new Date() };
      await order.save();

      return BaseService.sendSuccessResponse({ message: "Thank you for rating your order" });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /** Admin: all order reviews/ratings (#23). */
  async getOrderReviews(req) {
    try {
      const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
      const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
      const filter = { "review.rating": { $exists: true } };
      if (req.query.rating) filter["review.rating"] = Number(req.query.rating);

      const [reviews, total, stats] = await Promise.all([
        OrderModel.find(filter)
          .sort({ "review.createdAt": -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .select("review items totalAmount orderStatus createdAt userId")
          .populate("userId", "firstName lastName email image")
          .populate("items.product", "title images"),
        OrderModel.countDocuments(filter),
        OrderModel.aggregate([
          { $match: { "review.rating": { $exists: true } } },
          { $group: { _id: null, average: { $avg: "$review.rating" }, count: { $sum: 1 } } },
        ]),
      ]);

      return BaseService.sendSuccessResponse({
        message: reviews,
        summary: {
          averageRating: stats[0] ? Math.round(stats[0].average * 10) / 10 : 0,
          totalReviews: stats[0]?.count || 0,
        },
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: this.server_error_message });
    }
  }

  /** Adds explicit date/time strings so clients don't have to format them (#19). */
  static withComputedFields(order) {
    const o = typeof order.toObject === "function" ? order.toObject() : order;
    const local = moment(o.createdAt).tz(APP_TIMEZONE);
    o.orderDate = local.format("YYYY-MM-DD");
    o.orderTime = local.format("hh:mm A");
    o.orderDateTime = local.format("DD MMM YYYY, hh:mm A");
    o.subtotal = o.subtotal || Math.max((o.totalAmount || 0) - (o.deliveryPrice || 0) - (o.vat || 0) - (o.serviceCharge || 0), 0);
    o.canCancel = CANCELLABLE_STATUSES.includes(o.orderStatus);
    return o;
  }

  static calculateDelivery(items) {
    return calculateDelivery(items);
  }
}

module.exports = OrderService;
