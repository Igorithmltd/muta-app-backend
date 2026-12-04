const mongoose = require("mongoose");

const NotificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    type: {
      type: String,
      enum: ['streak', 'weight', 'challenge', 'system', 'coach', 'order', 'gift', 'forum', 'subscription'], // add more types as needed
      default: 'system',
    },
    // timestamp: { type: Date, default: Date.now },
    isRead: {type: Boolean, default: false},
    data: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

const NotificationModel = mongoose.model("Notification", NotificationSchema);
module.exports = NotificationModel;
