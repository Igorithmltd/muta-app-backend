const mongoose = require("mongoose");

const CouponSchema = new mongoose.Schema(
  {
    // coachId: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: "User",
    //   required: true,
    // },
    giftedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    usedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    planId: {
        type: String,
        required: true,
    },
    code: { type: String, required: true },
    recipientEmail: { type: String },
    recipientName: { type: String },
    phoneNumber: { type: String },
    expiresAt: { type: Date, required: true },
    used: { type: Boolean, default: false },
    reference: {type: String},
    // authorizationCode: { type: String, required: true },
    // customerCode: { type: String, required: true },
    subscriptionCode: { type: String, default: null },
    amount: { type: Number, required: true },
    // Set when the recipient already has a MutaFit account (or on redemption)
    recipientUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    duration: { type: String, enum: ["monthly", "yearly"] },
    giftMessage: { type: String },
    usedAt: { type: Date },
    // Expired-unused coupons are refunded to the sender's coupon balance once
    refunded: { type: Boolean, default: false },
    refundedAt: { type: Date },
    couponBalanceUsed: { type: Number, default: 0 },
  },
  { timestamps: true }
);

CouponSchema.index({ code: 1 });
CouponSchema.index({ giftedByUserId: 1, createdAt: -1 });
CouponSchema.index({ recipientEmail: 1 });

const CouponModel = mongoose.model("Coupon", CouponSchema);
module.exports = CouponModel;
