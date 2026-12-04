const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ChatRoom",
      required: true,
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    seenBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ["text", "image", "file"],
      default: "text",
    },
    isFlagged: {
      type: Boolean,
      default: false,
    },
    flaggedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    flaggedAt: { type: Date },
    flagReason: { type: String },
    // Soft delete (admin moderation)
    isDeleted: { type: Boolean, default: false },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    deletedAt: { type: Date },
    // Users tagged (@mentioned) in the message
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    file: {
      imageurl: String,
      publicId: String
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

MessageSchema.index({message: 'text'});
// ✅ Add virtual field for like count
MessageSchema.virtual("likeCount").get(function () {
  return this.likes?.length || 0;
});

MessageSchema.index({ createdAt: 1 });
MessageSchema.index({ isFlagged: 1, flaggedAt: -1 });


const MessageModel = mongoose.model("Message", MessageSchema);
module.exports = MessageModel;
