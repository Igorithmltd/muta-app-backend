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
  },
  { timestamps: true }
);

const VerificationApplicationModel = mongoose.model(
  "VerificationApplication",
  VerificationApplicationSchema
);
module.exports = VerificationApplicationModel;
