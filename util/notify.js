const NotificationModel = require("../models/notification.model");
const UserModel = require("../models/user.model");
const { sendPushNotification } = require("../services/firebase.service");

/**
 * Create an in-app notification and (best effort) send a push notification.
 * Never throws: notifications must not break the main flow.
 */
async function notifyUser(userId, { title, body, type = "system", data = {} }) {
  try {
    await NotificationModel.create({ userId, title, body, type, data });
    const user = await UserModel.findById(userId).select("deviceToken");
    if (user?.deviceToken) {
      await sendPushNotification({
        deviceToken: user.deviceToken,
        title,
        body,
        data: { type, ...data },
      });
    }
  } catch (error) {
    console.error("notifyUser error:", error.message);
  }
}

module.exports = { notifyUser };
