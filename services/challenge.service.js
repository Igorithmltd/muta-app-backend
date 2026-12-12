const ChallengeModel = require("../models/challenge.model");
const ChallengeActionModel = require("../models/challengeAction.model");
const NotificationModel = require("../models/notification.model");
const UserModel = require("../models/user.model");
const { empty } = require("../util");
const validateData = require("../util/validate");
const BaseService = require("./base");
const { sendPushNotification } = require("./firebase.service");

const { dayKey, effectiveDailyStreak, applyDailyCompletion } = require("../util/streak");

const {
  challengeRange,
  weekKey,
  currentWeek,
  today: todayRange,
  effectiveWeeklyStreak,
  applyWeeklyCompletion,
} = require("../util/challengeDates");

/**
 * A challenge can run for several days (daily) or weeks (weekly); the user's
 * tasks start fresh each day / each week. Returns true when the action was reset.
 */
function refreshDailyAction(challengeAction, challenge) {
  if (!challengeAction || !["daily", "weekly"].includes(challenge?.type)) return false;
  const period = challenge.type === "weekly" ? weekKey() : dayKey();
  const keyOf = (d) => (challenge.type === "weekly" ? weekKey(d) : dayKey(d));
  if (challengeAction.day === period) return false;
  if (!challengeAction.day && keyOf(challengeAction.createdAt || new Date()) === period) {
    challengeAction.day = period;
    return true;
  }
  challengeAction.day = period;
  challengeAction.status = "in-progress";
  challengeAction.tasks = (challenge.tasks || []).map((t) => ({
    _id: t._id,
    buttonLabel: t.buttonLabel,
    title: t.title,
    status: "in-progress",
  }));
  return true;
}

class ChallengeService extends BaseService {
  async createChallenge(req) {
    try {
      const post = req.body;

      const validateRule = {
        title: "string|required",
        goal: "string|required",
        duration: "integer|required",
        type: "string|required|in:daily,weekly",
        difficulty: "string|required|in:beginner,intermediate,advanced",
        startDate: "required",
        tasks: "array|required",
        "tasks.*.buttonLabel": "string|required",
        "tasks.*.title": "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
        "email.email": "Please provide a valid :attribute.",
        "in.difficulty": "Please provide a valid :attribute level.",
        array: ":attribute must be an array.",
      };

      const validateResult = validateData(post, validateRule, validateMessage);

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      const existingChallenge = await ChallengeModel.findOne({
        title: post.title,
      });
      if (existingChallenge) {
        return BaseService.sendFailedResponse({
          error: "Challenge with this title already exists",
        });
      }

      // Whole calendar days in Africa/Lagos; endDate optional
      const range = challengeRange(post.type, post.startDate, post.endDate);
      if (range.error) return BaseService.sendFailedResponse({ error: range.error });

      const newChallenge = {
        title: post.title,
        goal: post.goal,
        duration: post.duration,
        ...(post.durationUnit && { durationUnit: post.durationUnit }),
        type: post.type,
        difficulty: post.difficulty,
        tasks: post.tasks,
        ...(post.image?.imageUrl && {
          image: { imageUrl: post.image.imageUrl, publicId: post.image.publicId || "" },
        }),
        startDate: range.startDate,
        endDate: range.endDate,
      };

      const challenge = new ChallengeModel(newChallenge);
      const savedChallenge = await challenge.save();

      // --- Notification creation for all users (non-coach/admin) ---
      const users = await UserModel.find({ userType: "user" }, "_id");
      const notifications = users.map((u) => ({
        userId: u._id,
        title: `New challenge: ${savedChallenge.title}`,
        body: `Push your limits with our latest challenge "${savedChallenge.title}". Join now and achieve your goals!`,
        time: new Date(),
        type: "challenge",
      }));

      // Bulk insert notifications
      await NotificationModel.insertMany(notifications);

      const receiverData = {
        topic: "all-users",
        title: `New challenge: ${savedChallenge.title}`,
        body: `Push your limits with our latest challenge "${savedChallenge.title}". Join now and achieve your goals!`,
      };

      await sendPushNotification(receiverData);

      return BaseService.sendSuccessResponse({
        message: "Challenge created successfully",
        challenge: savedChallenge,
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse({ error: "Internal server error" });
    }
  }
  async getChallenges(req) {
    try {
      const type = req.query.type || "";
      const filter = type ? { type } : {};

      const challenges = await ChallengeModel.find(filter).sort({
        createdAt: -1,
      });
      return BaseService.sendSuccessResponse({ message: challenges });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async getChallenge(req) {
    try {
      const challengeId = req.params.id;

      const challenge = await ChallengeModel.findById(challengeId);
      if (!challenge) {
        return BaseService.sendFailedResponse({
          error: "Challenge not found",
        });
      }

      return BaseService.sendSuccessResponse({ message: challenge });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async updateChallenge(req) {
    try {
      const challengeId = req.params.id;
      const post = req.body;

      const challenge = await ChallengeModel.findById(challengeId);
      if (!challenge) {
        return BaseService.sendFailedResponse({
          error: "Challenge not found",
        });
      }

      const challengeExists = post.title
        ? await ChallengeModel.findOne({
            title: post.title,
            _id: { $ne: challengeId }, // Exclude the current challenge
          })
        : null;
      if (challengeExists) {
        return BaseService.sendFailedResponse({
          error: "Challenge with this title already exists",
        });
      }

      const update = {};
      for (const k of ["title", "goal", "duration", "durationUnit", "difficulty", "tasks"]) {
        if (post[k] !== undefined) update[k] = post[k];
      }
      if (post.image?.imageUrl) {
        update.image = { imageUrl: post.image.imageUrl, publicId: post.image.publicId || "" };
      }
      // Dates: only change them when sent (same whole-day rules as create)
      if (post.startDate || post.endDate) {
        const range = challengeRange(
          challenge.type,
          post.startDate || challenge.startDate,
          post.endDate || (post.startDate ? undefined : challenge.endDate)
        );
        if (range.error) return BaseService.sendFailedResponse({ error: range.error });
        update.startDate = range.startDate;
        update.endDate = range.endDate;
      }

      const updatedChallenge = await ChallengeModel.findByIdAndUpdate(
        challengeId,
        { $set: update },
        // {
        //   $set: {
        //     title: req.body.title || challenge.title,
        //     goal: req.body.goal || challenge.goal,
        //     duration: req.body.duration || challenge.duration,
        //     durationUnit: req.body.durationUnit || challenge.durationUnit,
        //     type: req.body.type || challenge.type,
        //     difficulty: req.body.difficulty || challenge.difficulty,
        //     tasks: req.body.tasks || challenge.tasks,
        //     image: {
        //       imageUrl: req.body.image.imageUrl || challenge.image.imageUrl,
        //       publicId: req.body.image.publicId || challenge.image.publicId,
        //     },
        //   },
        // },
        { new: true }
      );
      if (!updatedChallenge) {
        return BaseService.sendFailedResponse({
          error: "Failed to update challenge",
        });
      }
      return BaseService.sendSuccessResponse({
        message: "Challenge updated successfully",
        challenge: updatedChallenge,
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async deleteChallenge(req) {
    try {
      const challengeId = req.params.id;

      const challenge = await ChallengeModel.findById(challengeId);
      if (!challenge) {
        return BaseService.sendFailedResponse({
          error: "Challenge not found",
        });
      }

      const deleteChallenge = await ChallengeModel.findByIdAndDelete(
        challengeId
      );
      return BaseService.sendSuccessResponse({
        message: "Challenge deleted successfully",
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async joinChallenge(req) {
    const userId = req.user.id;
    const post = req.body;

    const validateRule = {
      challengeId: "string|required",
    };

    const validateMessage = {
      required: ":attribute is required",
    };

    const validateResult = validateData(post, validateRule, validateMessage);

    if (!validateResult.success) {
      return BaseService.sendFailedResponse({ error: validateResult.data });
    }

    const challenge = await ChallengeModel.findById(post.challengeId);
    if (!challenge) {
      return BaseService.sendFailedResponse({
        error: "Challenge not found",
      });
    }

    const joinedChallenge = await ChallengeActionModel.findOne({
      userId,
      challengeId: post.challengeId,
    });
    if (joinedChallenge) {
      if (refreshDailyAction(joinedChallenge, challenge)) await joinedChallenge.save();
      return BaseService.sendSuccessResponse({
        message: "You have already joined this challenge",
        challenge: joinedChallenge,
      });
    }

    const newUserChallenge = new ChallengeActionModel({
      userId,
      challengeId: post.challengeId,
      tasks: challenge.tasks,
      day: challenge.type === "weekly" ? weekKey() : dayKey(),
    });

    (await newUserChallenge.save()).populate("challengeId");

    return BaseService.sendSuccessResponse({
      message: "Challenge joined successfully",
      challenge: newUserChallenge,
    });
  }
  async markChallengeTask(req) {
    const userId = req.user.id;
    const post = req.body;

    const validateRule = {
      challengeTaskId: "string|required",
      challengeId: "string|required",
    };

    const validateMessage = {
      required: ":attribute is required",
    };

    const validateResult = validateData(post, validateRule, validateMessage);

    if (!validateResult.success) {
      return BaseService.sendFailedResponse({ error: validateResult.data });
    }

    // Load challenge
    const challenge = await ChallengeModel.findById(post.challengeId);
    if (!challenge) {
      return BaseService.sendFailedResponse({ error: "Challenge not found" });
    }

    // Load user's challenge action
    const challengeAction = await ChallengeActionModel.findOne({
      userId,
      challengeId: post.challengeId,
    }).populate("challengeId");

    if (!challengeAction) {
      return BaseService.sendFailedResponse({
        error: "You have not joined this challenge",
      });
    }
    refreshDailyAction(challengeAction, challenge);

    // Find the task to mark
    const challengeTask = challengeAction.tasks.find(
      (task) => task._id.toString() === post.challengeTaskId
    );

    if (!challengeTask) {
      return BaseService.sendFailedResponse({
        error: "Challenge task not found",
      });
    }

    // If challenge already completed, return
    if (challengeAction.status === "completed") {
      return BaseService.sendSuccessResponse({
        message: "You have already completed this challenge",
      });
    }

    // If task already completed, return
    if (challengeTask.status === "completed") {
      return BaseService.sendSuccessResponse({
        message: "You have already completed this task",
      });
    }

    // Mark the task as completed
    challengeTask.status = "completed";

    // Check if all tasks are now completed
    const allTasksCompleted = challengeAction.tasks.every(
      (task) => task.status === "completed"
    );

    if (allTasksCompleted) {
      challengeAction.status = "completed";
    }

    await challengeAction.save();

    // Update streaks
    const user = await UserModel.findById(userId);
    if (!user) {
      return BaseService.sendFailedResponse({ error: "User not found" });
    }


    // Daily streak: counted once per day when ALL of today's tasks are done.
    // (Completing one task used to reset the streak to 0.)
    if (challenge.type === "daily" && allTasksCompleted) {
      applyDailyCompletion(user);
    }

    // Weekly streak: consecutive weeks in which the weekly challenge was
    // finished. (It used to go up after one task, and used the challenge's
    // start week instead of the current week.)
    if (challenge.type === "weekly" && allTasksCompleted) {
      applyWeeklyCompletion(user);
    }

    await user.save();

    return BaseService.sendSuccessResponse({
      message: "Task marked as completed",
      challengeCompleted: allTasksCompleted,
      dailyStreak: effectiveDailyStreak(user),
      weeklyStreak: effectiveWeeklyStreak(user),
    });
  }
  async getChallengeAction(req) {
    try {
      const challengeId = req.params.id;
      const userId = req.user.id;

      // Find the challenge action with populated challenge details
      const challengeAction = await ChallengeActionModel.findOne({
        challengeId,
        userId,
      }).populate("challengeId");

      if (!challengeAction) {
        return BaseService.sendFailedResponse({
          error: "Challenge action not found",
        });
      }
      if (refreshDailyAction(challengeAction, challengeAction.challengeId)) {
        await challengeAction.save();
      }

      // Fetch the user to get streak counts
      const user = await UserModel.findById(userId);

      if (!user) {
        return BaseService.sendFailedResponse({
          error: "User not found",
        });
      }

      // Prepare response with streak info added
      const responseData = {
        challengeAction,
        dailyStreak: effectiveDailyStreak(user),
        weeklyStreak: effectiveWeeklyStreak(user),
      };

      return BaseService.sendSuccessResponse({ message: responseData });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async getDailyChallenge(req) {
    try {
      const userId = req.user.id;
      const now = new Date();
      const day = todayRange(now);

      const user = await UserModel.findById(userId);

      if (!user) {
        return BaseService.sendFailedResponse({
          error: "User not found",
        });
      }

      // Running today (Africa/Lagos). The second condition keeps challenges
      // saved the old way (end = start instant) visible for their whole day.
      const dailyChallenge = await ChallengeModel.findOne({
        type: "daily",
        $or: [
          { startDate: { $lte: now }, endDate: { $gte: now } },
          { startDate: { $gte: day.start, $lte: day.end } },
        ],
      }).sort({ startDate: -1, _id: -1 });

      return BaseService.sendSuccessResponse({
        message: {
          dailyChallenge: dailyChallenge || {},
          dailyStreak: effectiveDailyStreak(user),
          weeklyStreak: effectiveWeeklyStreak(user),
        },
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async getWeeklyChallenge(req) {
    try {
      const userId = req.user.id;
      const now = new Date();
      const week = currentWeek(now); // Monday–Sunday, Africa/Lagos

      const user = await UserModel.findById(userId);

      if (!user) {
        return BaseService.sendFailedResponse({
          error: "User not found",
        });
      }

      // Prefer one running right now; otherwise any that overlaps this week.
      const weeklyChallenge =
        (await ChallengeModel.findOne({
          type: "weekly",
          startDate: { $lte: now },
          endDate: { $gte: now },
        }).sort({ startDate: -1, _id: -1 })) ||
        (await ChallengeModel.findOne({
          type: "weekly",
          startDate: { $lte: week.end },
          endDate: { $gte: week.start },
        }).sort({ startDate: -1, _id: -1 }));

      return BaseService.sendSuccessResponse({
        message: {
          weeklyChallenge: weeklyChallenge || {},
          dailyStreak: effectiveDailyStreak(user),
          weeklyStreak: effectiveWeeklyStreak(user),
        },
      });
    } catch (error) {
      console.log(error, "the error");
      return BaseService.sendFailedResponse(this.server_error_message);
    }
  }
  async resetChallengeAction(req) {
    try {
      const userId = req.user.id;
      const { challengeId } = req.body;

      // Validate input
      const validateRule = {
        challengeId: "string|required",
      };

      const validateMessage = {
        required: ":attribute is required",
      };

      const validateResult = validateData(
        { challengeId },
        validateRule,
        validateMessage
      );

      if (!validateResult.success) {
        return BaseService.sendFailedResponse({ error: validateResult.data });
      }

      // Fetch the diet action
      const challengeAction = await ChallengeActionModel.findOne({
        userId,
        challengeId,
      });

      if (!challengeAction) {
        return BaseService.sendFailedResponse({
          error: "You have not joined this challenge",
        });
      }

      // Reset progress, status, and all daily task statuses
      // challengeAction.streak = 0;
      challengeAction.status = "in-progress";

      challengeAction.tasks = challengeAction.tasks.map((task) => ({
        ...task.toObject(),
        status: "in-progress",
      }));

      await challengeAction.save();

      return BaseService.sendSuccessResponse({
        message: "Challenge progress reset successfully",
      });
    } catch (error) {
      return BaseService.sendFailedResponse({
        error: this.server_error_message,
      });
    }
  }
}

module.exports = ChallengeService;
