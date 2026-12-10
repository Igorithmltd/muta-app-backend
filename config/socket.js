const mongoose = require("mongoose");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const ChatRoomModel = require("../models/chatModel");
const CallLogModel = require("../models/call-log.model");
const MessageModel = require("../models/message.model");
const { sendPushNotification } = require("../services/firebase.service");

let io;
function setupSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  const users = {}; // userId -> socketId
  const groupId = "general-group-forum";

  // Middleware to authenticate users
  io.use((socket, next) => {
    const token = socket.handshake.query.token;
    if (!token) return next(new Error("Authentication error"));

    jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
      if (err) return next(new Error("Authentication error"));
      socket.userId = decoded.id;
      next();
    });
  });

  io.on("connection", async (socket) => {
    const userId = socket.handshake.auth.userId;
    if (!userId) return;

    users[userId] = socket.id;

    //join userId personal group
    // socket.join(userId.toString());


    // 1. Join general forum room
    const generalRoom = await ChatRoomModel.findOne({
      type: "group",
      name: "general",
    });
    if (generalRoom) {
      const isParticipant = generalRoom.participants.some(
        (id) => id.toString() === userId.toString()
      );
      if (!isParticipant) {
        generalRoom.participants.push(userId);
        await generalRoom.save();
      }
      const roomId = generalRoom._id.toString();
      socket.join(roomId);

      io.to(roomId).emit("userJoined", {
        userId,
        message: `User ${userId} joined the general room.`,
      });
    }

    // 2. Join all rooms the user is a part of
    const userRooms = await ChatRoomModel.find({ participants: userId });
    userRooms.forEach(async (room) => {
      const unreadMessages = await MessageModel.find({
        roomId: room._id,
        readBy: { $ne: userId },
      }).sort({ createdAt: 1 });

      if (unreadMessages.length > 0) {
        socket.emit("receiveUnreadMessages", {
          roomId: room._id,
          messages: unreadMessages,
        });
      }

      socket.join(room._id.toString());
    });

    // =================== JOIN ROOM ===================
    socket.on("joinRoom", (roomId) => {
      socket.join(roomId);
      console.log(`User ${userId} joined room ${roomId}`);
      io.to(roomId).emit("userJoined", {
        userId,
        message: `User ${userId} joined the room.`,
      });
    });

    // Mark messages as read
    socket.on("markAsRead", async ({ roomId }) => {
      try {
        // Add current userId to readBy array of each message
        await MessageModel.updateMany(
          {
            // _id: { $in: messageIds },
            roomId: roomId,
            readBy: { $ne: userId },
          },
          { $push: { readBy: userId } }
        );

        // Optionally emit an event back to notify others in the room
        io.to(roomId).emit("messagesRead", {
          userId,
          // messageIds,
        });
      } catch (error) {
        console.error("Error marking messages as read:", error);
        socket.emit("error", { message: "Could not mark messages as read" });
      }
    });

    // =================== LISTEN TO CALL ACTIONS ===================
    socket.on("endCall", async (data) => {
      // Update DB and notify other party
      const { sessionId } = data;
      const callLog = await CallLogModel.findOneAndUpdate(
        { sessionId },
        { status: "ended", endTime: new Date() }
      );

      io.to(callLog.receiverId.toString()).emit("endCall", callLog);
    });

    // =================== LEAVE ROOM ===================
    socket.on("leaveRoom", (roomId) => {
      socket.leave(roomId);
      console.log(`User ${userId} left room ${roomId}`);
      io.to(roomId).emit("userLeft", {
        userId,
        message: `User ${userId} left the room.`,
      });
    });

    // =================== SEND MESSAGE ===================
    socket.on("sendMessage", async (data) => {
      const messageId = data?.message?.id;
      const roomId = data?.roomId || null;
      if (!messageId || !mongoose.isValidObjectId(messageId) || !roomId) {
        return socket.emit("error", { message: "Invalid message" });
      }
      const message = await MessageModel.findById(messageId).catch(() => null);
      if (!message) {
        return socket.emit("error", {
          message: "Could not mark messages as read",
        });
      }
      try {
        // const newMessage = await MessageModel.create({
        //   sender: userId,
        //   room: roomId,
        //   message,
        //   type,
        // });
        message.readBy = [userId];

        await message.save();

        // Deliver to the room FIRST. Before, the push-notification code below
        // ran first and threw for any sender without an image
        // (sender.image.imageUrl), so the message was never broadcast.
        socket.to(roomId).emit("receiveMessage", data);

        const room = await ChatRoomModel.findById(roomId).populate("participants", "firstName image deviceToken");
        if(room !== null) {
          if(room.type === "private") {
            // Send push notification to receiver
            const receiver = room.participants.find(
              (participantId) => participantId._id.toString() !== userId.toString()
            );
            const user = room.participants.find(
              (participantId) => participantId._id.toString() === userId.toString()
            );
            // Fetch receiver's device token from your User model or another source
            // const receiver = await UserModel.findById(receiverId);
            // const receiverDeviceToken = receiver.deviceToken;

            const receiverData = {
              senderId: userId.toString(),
              senderName: user?.firstName || "",
              roomId: roomId.toString(),
              senderImage: user?.image?.imageUrl || "",
              message: message,
              // notificationType: "chat",
            };

            const notificationData = {
              notification: receiverData,
              notificationType: "chat"
            }

            if (receiver?.deviceToken) sendPushNotification({
              deviceToken: receiver.deviceToken,
              title: "Incoming Chat Message",
              body: `You have a new message`,
              data: notificationData,
              notificationType: "chat",
            });
          }else{
            const sender = room.participants.find(
              (participantId) => participantId._id.toString() === userId.toString()
            );

            const receivers = room.participants.filter(
              (participantId) => participantId._id.toString() !== userId.toString()
            );

            receivers.filter((r) => r?.deviceToken).forEach((receiver) => {
              const receiverData = {
                senderId: userId.toString(),
                senderName: sender?.firstName || "",
                roomId: roomId.toString(),
                senderImage: sender?.image?.imageUrl || "",
                message: message,
                // notificationType: "chat",
              };

              const notificationData = {
                notification: receiverData,
                notificationType: "forum"
              }
  
              sendPushNotification({
                deviceToken: receiver.deviceToken,
                title: "New Forum message",
                body: `${sender?.firstName || "Someone"} sent a message in the forum`,
                data: notificationData,
                notificationType: "forum",
              });
            });
          }

        }

      } catch (error) {
        console.error("Error sending message:", error);
      }
    });

    // =================== TYPING ===================
    socket.on("typing", ({ roomId, isTyping }) => {
      socket.to(roomId).emit("isTyping", { senderId: userId, isTyping });
    });

    // Like or unlike a message
    socket.on("likeMessage", async (data) => {
      try {
        const userId = socket.userId;
        const messageId = data.messageId;

        const message = await MessageModel.findById(messageId);
        if (!message) {
          return socket.emit("error", { message: "Message not found" });
        }

        const hasLiked = message.likes.some(
          (likeUserId) => likeUserId.toString() === userId.toString()
        );

        // if (hasLiked) {
        //   // Unlike: remove userId from likes array
        //   message.likes = message.likes.filter(
        //     (likeUserId) => likeUserId.toString() !== userId.toString()
        //   );
        // } else {
        //   // Like: add userId to likes array
        //   message.likes.push(userId);
        // }

        // await message.save();

        // Emit updated likes to room members
        io.to(message.roomId.toString()).emit("messageLiked", {
          messageId,
          likeCount: message.likes.length,
        });
      } catch (error) {
        console.error("Error liking message:", error);
        socket.emit("error", { message: "Could not like the message" });
      }
    });

    // =================== NUDGE ===================
    socket.on("nudge", (targetUserId) => {
      const targetSocketId = users[targetUserId];
      if (targetSocketId) {
        io.to(targetSocketId).emit("nudgeReceived", { from: userId });
      }
    });

    // =================== DISCONNECT ===================
    socket.on("disconnect", () => {
      console.log(`User ${userId} disconnected`);
      delete users[userId];

      // Notify all rooms (optional)
      socket.rooms.forEach((roomId) => {
        if (roomId !== socket.id) {
          io.to(roomId).emit("userLeft", {
            userId,
            message: `User ${userId} disconnected.`,
          });
        }
      });
    });

    // =================== UPDATE CALL ===================
    socket.on("callStatusUpdated", async ({ sessionId }) => {
      try {
        const callLog = await CallLogModel.findOne(
          { sessionId },
          // { status: "missed", endTime: new Date() },
          // { new: true }
        );

        if (!callLog) return;

        const targetUserId = callLog.receiverId.toString();
        const targetSocketId = users[targetUserId];
        if (targetSocketId) {
          io.to(targetSocketId).emit("callStatusUpdated", { callLog });
        }
      } catch (error) {
        console.error("Error handling update call:", error);
        socket.emit("error", { message: "Could not mark call as missed." });
      }
    });

    // =================== MISSED CALL ===================
    socket.on("missedCall", async ({ sessionId }) => {
      try {
        const callLog = await CallLogModel.findOne(
          { sessionId },
          // { status: "missed", endTime: new Date() },
          // { new: true }
        );

        if (!callLog) return;

        const targetUserId = callLog.receiverId.toString();
        const targetSocketId = users[targetUserId];
        if (targetSocketId) {
          io.to(targetSocketId).emit("missedCall", { callLog });
        }
      } catch (error) {
        console.error("Error handling missed call:", error);
        socket.emit("error", { message: "Could not mark call as missed." });
      }
    });

    // =================== DECLINED CALL ===================
    socket.on("declinedCall", async ({ sessionId }) => {
      try {
        const callLog = await CallLogModel.findOne(
          { sessionId },
          // { status: "declined", endTime: new Date() },
          // { new: true }
        );

        if (!callLog) return;

        const targetUserId = callLog.callerId.toString(); // inform the caller
        const targetSocketId = users[targetUserId];
        if (targetSocketId) {
          io.to(targetSocketId).emit("declinedCall", { callLog });
        }
      } catch (error) {
        console.error("Error handling declined call:", error);
        socket.emit("error", { message: "Could not decline call." });
      }
    });
    // =================== Ringing CALL ===================
    socket.on("ringingCall", async ({ sessionId }) => {
      try {
        const callLog = await CallLogModel.findOne(
          { sessionId },
          // { status: "declined", endTime: new Date() },
          // { new: true }
        );

        if (!callLog) return;

        const targetUserId = callLog.callerId.toString(); // inform the caller
        const targetSocketId = users[targetUserId];
        if (targetSocketId) {
          io.to(targetSocketId).emit("ringingCall", { callLog });
        }
      } catch (error) {
        console.error("Error handling ringing call:", error);
        socket.emit("error", { message: "Could not ring a call." });
      }
    });
    // =================== De Ringing CALL ===================
    socket.on("deringingCall", async ({ sessionId }) => {
      try {
        const callLog = await CallLogModel.findOne(
          { sessionId },
          // { status: "declined", endTime: new Date() },
          // { new: true }
        );

        if (!callLog) return;

        const targetUserId = callLog.callerId.toString(); // inform the caller
        const targetSocketId = users[targetUserId];
        if (targetSocketId) {
          io.to(targetSocketId).emit("deringingCall", { callLog });
        }
      } catch (error) {
        console.error("Error handling de ringing call:", error);
        socket.emit("error", { message: "Could not de ring a call." });
      }
    });
  });

  io.engine.on("upgrade", (req) => {
    console.log("WebSocket upgrade request received");
  });
  io.engine.on("error", (err) => {
    console.error("Engine error:", err);
  });

  return io;
}

function getIO() {
  if (!io) {
    throw new Error("Socket.io not initialized! Call setupSocket(server) first.");
  }
  return io;
}


module.exports = setupSocket;
module.exports.getIO = getIO