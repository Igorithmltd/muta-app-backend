// models/Order.js
const mongoose = require("mongoose");

const OrderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        quantity: { type: Number, required: true },
        price: { type: Number, required: true },
        color: {
            type: String,
          },
          size: {
            type: String,
        },
      },
    ],
    shippingAddress: {
      fullName: String,
      phoneNumber: String,
      address: String,
      region: String,
      city: String,
      deliveryNote: String,
    },
    totalAmount: {
      type: Number,
      required: true,
    },
    paymentReference: String,
    paymentDate: Date,
    paymentStatus: {
      type: String,
      enum: ["pending", "success", "failed"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      enum: ["paystack", "on-delivery"],
      default: "paystack",
    },
    orderStatus: {
      type: String,
      enum: ["pending", "processing", "shipped", "delivered", "cancelled"],
      default: "pending",
    },
    review: {
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
      comment: { type: String },
      rating: {
        type: Number,
        min: 1,
        max: 5,
      },
      createdAt: {
        type: Date,
      },
    },
    deliveryPrice: {
      type: Number,
      default: 0,
    },
    // Price breakdown so the checkout total is fully explained to the user
    subtotal: { type: Number, default: 0 },
    serviceCharge: { type: Number, default: 0 },
    vat: { type: Number, default: 0 },
    statusHistory: [
      {
        status: String,
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        note: String,
        changedAt: { type: Date, default: Date.now },
      },
    ],
    cancelledAt: { type: Date },
    cancelReason: { type: String },
    cancelledBy: { type: String, enum: ["user", "admin"] },
    refundStatus: {
      type: String,
      enum: ["none", "pending", "refunded"],
      default: "none",
    },
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ userId: 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1 });

const OrderModel = mongoose.model("Order", OrderSchema);
module.exports = OrderModel
