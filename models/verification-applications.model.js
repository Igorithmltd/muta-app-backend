const mongoose = require("mongoose");

const VerificationApplicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "revoked"],
      default: "pending",
    },
    governmentIssuedId: {
      imageUrl: { type: String },
      publicId: { type: String },
    },
    coachCertificate: {
      imageUrl: { type: String },
      publicId: { type: String },
    },
    submittedAt: Date,
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    revokedAt: Date,
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    revokeReason: String,
    rejectReason: String,
    // How many times the coach has submitted (1 = first application).
    submissionCount: { type: Number, default: 1 },
    // Audit trail of every review action, newest last.
    history: [
      {
        _id: false,
        action: {
          type: String,
          enum: ["submitted", "resubmitted", "approved", "rejected", "revoked", "restored"],
        },
        status: String,
        by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        reason: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

VerificationApplicationSchema.index({ status: 1, submittedAt: 1 });
VerificationApplicationSchema.index({ userId: 1 });

const VerificationApplicationModel = mongoose.model(
  "VerificationApplication",
  VerificationApplicationSchema
);
module.exports = VerificationApplicationModel;
