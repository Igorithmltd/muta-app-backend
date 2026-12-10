const BaseService = require("./base");
const { empty } = require("../util");
const validateData = require("../util/validate");
const ChatRoomModel = require("../models/chatModel");
const MessageModel = require("../models/message.model");
const mongoose = require("mongoose");
const UserModel = require("../models/user.model");
const { notifyUser } = require("../util/notify");

// Fields the apps need to show a message author. The mobile app requires
// status, isVerified, isRegistrationComplete and userType when it parses a
// user: getUnreadMessages/searchMessage only sent name/email/image, so as soon
// as the forum had an unread message the app failed to load it at all.
// Never send password hashes or OTPs.
const PUBLIC_USER_FIELDS =
  "firstName lastName email phoneNumber image userType status isVerified isRegistrationComplete isVerifiedCoach specialty yearsOfExperience location focusArea fitnessLevel gender createdAt updatedAt";

/** Messages whose author account was deleted have senderId = null; the app crashed on them. */
const withAuthor = (messages) => messages.filter((m) => m.senderId);

class ChatService extends BaseService {
  async createMessage(req) {
    const post = req.body;
    const userId = req.user.id;

    const validateRule = {
      roomId: "string|required",
      message: "string|required",
    };

    const validateMessage = {
      required: ":attribute is required",
      string: ":attribute is a string",
    };

    const validateResult = validateData(post, validateRule, validateMessage);

    if (!validateResult.success) {
      return BaseService.sendFailedResponse({ error: validateResult.data });
    }

    const { message, roomId, receiverId } = post;
    // Optional: user ids tagged in the message (e.g. admin tagging a user)
    const mentions = Array.isArray(post.mentions)
      ? post.mentions.filter((id) => mongoose.isValidObjectId(id))
      : [];

    const newMessage = await MessageModel.create({
      senderId: userId,
      ...(receiverId && { receiverId }),
      readBy: [userId],
      message: message,
      roomId: roomId,
      mentions,
    });

    if (mentions.length) {
      const sender = await UserModel.findById(userId).select("firstName lastName userType");
      const senderName =
        sender?.userType === "admin" ? "MutaFit Admin" : sender?.firstName || "Someone";
      for (const mentioned of mentions) {
        if (String(mentioned) === String(userId)) continue;
        notifyUser(mentioned, {
          title: "You were mentioned in the forum",
          body: `${senderName}: ${String(message).slice(0, 80)}`,
          type: "forum",
          data: { roomId: String(roomId), messageId: String(newMessage._id) },
        });
      }
    }

    // The apps send their own socket event after this request; the admin web
    // app doesn't, so its forum posts only appeared after a refresh. Push
    // them to the room here, in the shape the mobile app parses.
    if (req.user.userType === "admin") {
      const admin = await UserModel.findById(userId).select("firstName lastName email image");
      ChatService.emitToRoom(roomId, "receiveMessage", {
        roomId: String(roomId),
        type: "text",
        message: ChatService.toAppMessage(newMessage, admin),
      });
    }

    return BaseService.sendSuccessResponse({
      message: newMessage,
    });
  }

  /** A message in the mobile app's ForumMessageEntity JSON shape. */
  static toAppMessage(message, author) {
    return {
      id: String(message._id),
      forumId: String(message.roomId),
      content: message.message,
      createdAt: new Date(message.createdAt || Date.now()).toISOString(),
      author: {
        id: String(author?._id || message.senderId),
        firstName: author?.firstName || "MutaFit",
        lastName: author?.lastName || "Admin",
        email: author?.email || "",
        image: author?.image?.imageUrl ? { imageUrl: author.image.imageUrl, publicId: author.image.publicId || "" } : null,
        isVerified: true,
        isRegistrationComplete: true,
        userType: "user",
        profileEntity: {
          runtimeType: "userProfile",
          gender: "nill",
          age: "nil",
          weight: null,
          height: null,
          fitnessGoal: [],
          fitnessLevel: "beginner",
        },
      },
      reactionsCount: 0,
      isLiked: false,
      messageStatus: "sent",
    };
  }
  async createPrivateChat(req) {
    const post = req.body;
    const userId = req.user.id;

    const validateRule = {
      coachId: "string|required",
    };

    const validateMessage = {
      required: ":attribute is required",
      string: ":attribute is a string",
    };

    const validateResult = validateData(post, validateRule, validateMessage);

    if (!validateResult.success) {
      return BaseService.sendFailedResponse({ error: validateResult.data });
    }
    const { coachId } = req.body;

    let chat = await ChatRoomModel.findOne({
      type: "private",
      participants: { $all: [userId, coachId] },
    });

    if (!chat) {
      chat = await ChatRoomModel.create({
        type: "private",
        participants: [userId, coachId],
      });
    }

    return BaseService.sendSuccessResponse({ message: chat });
  }
  async getMyChats(req) {
    try {
      
      const userId = req.user.id;
  
      const chats = await ChatRoomModel.find({ participants: userId, type: 'private' }).populate(
        "participants",
        PUBLIC_USER_FIELDS
      );

      return BaseService.sendSuccessResponse({ message: chats });
    } catch (error) {
      return BaseService.sendFailedResponse({error: error.message})
    }
  }
  async getChatMessages(req) {
    const { id } = req.params;
    const userId = req.user.id
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return BaseService.sendFailedResponse({ error: "Invalid chat room ID" });
    }

    const afterTime = req.query.afterTime
      ? new Date(req.query.afterTime)
      : null;
    const beforeTime = req.query.beforeTime
      ? new Date(req.query.beforeTime)
      : null;

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 50;
    const skip = (page - 1) * limit;

    // Build the query filter dynamically
    const filter = { roomId: id };

    if (afterTime && beforeTime) {
      filter.createdAt = { $gt: afterTime, $lt: beforeTime };
    } else if (afterTime) {
      filter.createdAt = { $gt: afterTime };
    } else if (beforeTime) {
      filter.createdAt = { $lt: beforeTime };
    }

    // Deleted messages are never returned. Flagged messages are hidden from
    // users and coaches; admins still get them (with isFlagged = true) so the
    // admin forum view can mark them visibly.
    filter.isDeleted = { $ne: true };
    if (req.user.userType !== 'admin') {
      filter.isFlagged = { $ne: true };
    }

    const messages = await MessageModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("senderId", PUBLIC_USER_FIELDS)
      .populate("receiverId", PUBLIC_USER_FIELDS)
      .populate("likes", "_id firstName lastName image")
      .populate("readBy", "firstName lastName email image");

    const totalMessages = await MessageModel.countDocuments(filter);
    const totalPages = Math.ceil(totalMessages / limit);

    const enrichedMessages = withAuthor(messages).map((msg) => {
      const msgObj = msg.toObject();

      msgObj.isLikedByMe = msg.likes.some(
        (likedUser) => likedUser._id.toString() === userId.toString()
      );

      // msgObj.isReadByMe = msg.readBy.some(
      //   (reader) => reader._id.toString() === userId.toString()
      // );

      return msgObj;
    });

    return BaseService.sendSuccessResponse({
      message: enrichedMessages,
      pagination: {
        page,
        limit,
        totalPages,
        totalMessages,
      },
    });
  }
  async generalChat(req) {
    const generalChat = await ChatRoomModel.findOne({
      name: "general",
    }).populate("participants", PUBLIC_USER_FIELDS);
    if (!generalChat) {
      return BaseService.sendFailedResponse({
        error: "General chat room not found",
      });
    }

    return BaseService.sendSuccessResponse({
      message: generalChat,
    });
  }
  async searchMessage(req) {
    try {
      const { roomId, keyword } = req.query;
      const userId = req.user.id
      if (!roomId) {
        return BaseService.sendFailedResponse({ error: "roomId is required" });
      }

      if (!keyword) {
        return BaseService.sendSuccessResponse({ message: [] });
      }

      const filter = {
        roomId: roomId,
        message: { $regex: keyword, $options: "i" }, // contains keyword anywhere
      }

      filter.isDeleted = { $ne: true };
      if (req.user.userType !== 'admin') {
        filter.isFlagged = { $ne: true };
      }

      const messages = await MessageModel.find(filter)
        .sort({ createdAt: -1 })
        .populate("senderId", PUBLIC_USER_FIELDS)
        .populate("receiverId", PUBLIC_USER_FIELDS)
        .populate("likes", "_id firstName lastName image")
        .populate("readBy", "firstName lastName email image");


      const enrichedMessages = withAuthor(messages).map((msg) => {
        const msgObj = msg.toObject();

        msgObj.isLikedByMe = msg.likes.some(
          (likedUser) => likedUser._id.toString() === userId.toString()
        );

        // msgObj.isReadByMe = msg.readBy.some(
        //   (reader) => reader._id.toString() === userId.toString()
        // );

        return msgObj;
      });

      return BaseService.sendSuccessResponse({
        message: enrichedMessages,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: error.message });
    }
  }
  async likeMessage(req) {
    try {
      const userId = req.user.id; // assuming you have auth middleware
    const { id: messageId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return BaseService.sendFailedResponse({ error: "Invalid message ID" });
    }
    const message = await MessageModel.findById(messageId);
    if (!message) {
      return res.status(404).json({ error: "Message not found" });
    }

    const hasLiked = message.likes.some(
      (likeUserId) => likeUserId.toString() === userId.toString()
    );

    if (hasLiked) {
      // Unlike
      message.likes = message.likes.filter(
        (likeUserId) => likeUserId.toString() !== userId.toString()
      );
    } else {
      // Like
      message.likes.push(userId);
    }

    await message.save();

      return BaseService.sendSuccessResponse({
        message: `Message ${hasLiked ? "unliked" : "liked"} successfully`,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: error.message });
    }
  }
  async unreadUserMessages(req) {
    try {
      const userId = req.user.id
      const roomId = req.query.roomId

      const page = parseInt(req.query.page, 10) || 1;
      const limit = parseInt(req.query.limit, 10) || 50;
      const skip = (page - 1) * limit;

      const filter = {
        receiverId: userId,
        readBy: { $ne: userId },
      }

      if(roomId){
        filter.roomId = roomId
      }

      filter.isDeleted = { $ne: true };
      if (req.user.userType !== 'admin') {
        filter.isFlagged = { $ne: true };
      }

      const messages = await MessageModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("senderId", PUBLIC_USER_FIELDS)
      .populate("receiverId", PUBLIC_USER_FIELDS)
      .populate("likes", "_id firstName lastName image")
      .populate("readBy", "firstName lastName email image");

    const totalMessages = await MessageModel.countDocuments(filter);
    const totalPages = Math.ceil(totalMessages / limit);

    const enrichedMessages = withAuthor(messages).map((msg) => {
      const msgObj = msg.toObject();

      msgObj.isLikedByMe = msg.likes.some(
        (likedUser) => likedUser._id.toString() === userId.toString()
      );

      // msgObj.isReadByMe = msg.readBy.some(
      //   (reader) => reader._id.toString() === userId.toString()
      // );

      return msgObj;
    });

    return BaseService.sendSuccessResponse({
      message: enrichedMessages,
      pagination: {
        page,
        limit,
        totalPages,
        totalMessages,
      },
    });

      return BaseService.sendSuccessResponse({
        message: messages,
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: error.message });
    }
  }
  /**
   * Admin flags / unflags a forum message (#26, #27).
   * Body (optional): { flagged: boolean, reason: string }. Without `flagged`
   * the flag is toggled (old behaviour).
   * Fixes: `res` was undefined when the message did not exist, and nothing
   * told connected clients, so the admin saw "no response".
   */
  async flagMessage(req) {
    try {
      const { id: messageId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(messageId)) {
        return BaseService.sendFailedResponse({ error: "Invalid message ID" });
      }
      const message = await MessageModel.findById(messageId);
      if (!message || message.isDeleted) {
        return BaseService.sendFailedResponse({ error: "Message not found" }, 404);
      }

      const flagged =
        typeof req.body?.flagged === "boolean" ? req.body.flagged : !message.isFlagged;

      message.isFlagged = flagged;
      message.flaggedBy = flagged ? req.user.id : undefined;
      message.flaggedAt = flagged ? new Date() : undefined;
      message.flagReason = flagged ? req.body?.reason : undefined;
      await message.save();

      ChatService.emitToRoom(message.roomId, "messageFlagged", {
        messageId: String(message._id),
        roomId: String(message.roomId),
        isFlagged: flagged,
        flaggedAt: message.flaggedAt || null,
      });

      return BaseService.sendSuccessResponse({
        message: `Message ${flagged ? "flagged" : "unflagged"} successfully`,
        data: {
          _id: message._id,
          isFlagged: message.isFlagged,
          flaggedAt: message.flaggedAt,
          flagReason: message.flagReason,
        },
      });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: error.message });
    }
  }

  /** Admin deletes (soft) a forum message. Senders may delete their own. */
  async deleteMessage(req) {
    try {
      const { id: messageId } = req.params;
      if (!mongoose.Types.ObjectId.isValid(messageId)) {
        return BaseService.sendFailedResponse({ error: "Invalid message ID" });
      }
      const message = await MessageModel.findById(messageId);
      if (!message || message.isDeleted) {
        return BaseService.sendFailedResponse({ error: "Message not found" }, 404);
      }
      const isOwner = String(message.senderId) === String(req.user.id);
      if (req.user.userType !== "admin" && !isOwner) {
        return BaseService.sendFailedResponse({ error: "You can only delete your own messages" }, 403);
      }

      message.isDeleted = true;
      message.deletedBy = req.user.id;
      message.deletedAt = new Date();
      await message.save();

      ChatService.emitToRoom(message.roomId, "messageDeleted", {
        messageId: String(message._id),
        roomId: String(message.roomId),
      });

      return BaseService.sendSuccessResponse({ message: "Message deleted successfully" });
    } catch (error) {
      return BaseService.sendFailedResponse({ error: error.message });
    }
  }

  static emitToRoom(roomId, event, payload) {
    try {
      const { getIO } = require("../config/socket");
      getIO().to(String(roomId)).emit(event, payload);
    } catch (error) {
      // socket not initialised (e.g. scripts/tests) — ignore
    }
  }
}

module.exports = ChatService;
