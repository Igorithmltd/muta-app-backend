const mongoose = require("mongoose");

const SubscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true},
    coachId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      // required: true,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      // required: true,
    },
    categoryId: { 
      type: mongoose.Schema.Types.ObjectId,
      //  required: true 
    }, // New field
    // reference: { type: String, required: true },
    status: {
      type: String,
      // scheduled = a gift redeemed while another subscription was active;
      // it starts automatically when that one ends (see cron).
      enum: ["active", "pending", "cancelled", "expired", "scheduled", "failed"],
      default: "pending",
    },
    startDate: { type: Date, default: Date.now },
    // expiryDate: { type: Date },
    paystackSubscriptionId: { type: String },
    subscriptionCode: { type: String, unique: true, sparse: true },
    paystackAuthorizationToken: { type: String, default: null },
    currentPeriodEnd: { type: Date },
    nextPaymentDate: { type: Date },
    cancelledAt: { type: Date },
    lastPaymentAt: { type: Date },
    isGift: { type: Boolean, default: false },
    planCode: {type: String},
    authorizationCode: {type: String},
    paystackEmailToken: {type: String},
    amount: {type: Number},
    // User cancelled auto-renew: access continues until currentPeriodEnd
    cancelAtPeriodEnd: { type: Boolean, default: false },
    cancelReason: { type: String },
    // Premium users can be subscribed to more than one coach.
    // coachId is kept as the "primary" coach for backward compatibility.
    coaches: [
      {
        coach: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    giftCouponId: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon" },
  },
  { timestamps: true }
);

SubscriptionSchema.index({ user: 1, status: 1 });
SubscriptionSchema.index({ "coaches.coach": 1, status: 1 });
SubscriptionSchema.index({ coachId: 1, status: 1 });

SubscriptionSchema.index({
  authorizationCode: 1,
  user: 1,
  paystackSubscriptionId: 1,
});

const SubscriptionModel = mongoose.model("Subscription", SubscriptionSchema);
module.exports = SubscriptionModel;
