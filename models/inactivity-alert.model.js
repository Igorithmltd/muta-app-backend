const mongoose = require("mongoose");

// One row per coach/client pair. Used so a coach is alerted once per
// inactivity streak instead of every day.
const InactivityAlertSchema = new mongoose.Schema(
  {
    coachId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    lastActivityAt: { type: Date },
    lastAlertAt: { type: Date },
  },
  { timestamps: true }
);

InactivityAlertSchema.index({ coachId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("InactivityAlert", InactivityAlertSchema);
