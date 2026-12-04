const mongoose = require("mongoose");

// Daily step count synced from the device (Health Connect / HealthKit).
const StepEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true }, // YYYY-MM-DD (user local date)
    steps: { type: Number, default: 0, min: 0 },
    goal: { type: Number, default: 8000 },
    source: { type: String, default: "device" },
  },
  { timestamps: true }
);

StepEntrySchema.index({ userId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("StepEntry", StepEntrySchema);
