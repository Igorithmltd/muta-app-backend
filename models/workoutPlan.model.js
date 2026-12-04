// models/Post.ts
const mongoose = require("mongoose");
const WorkoutPlanActionModel = require("./workoutPlanAction.model");

const WorkoutPlanSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, unique: true },
    description: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ["active", "inactive"],
      default: "active",
    },
    image: {
      imageUrl: { type: String },
      publicId: { type: String },
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DietCategory",
      required: true,
    },
    calories: { type: Number, required: true },
    roundsCount: { type: Number, required: true },
    duration: { type: Number, required: true },
    level: {
      type: String,
      required: true,
      enum: ["beginner", "intermediate", "advanced"],
      default: "beginner",
    },
    recommended: { type: String, enum: ["YES", "NO"], default: "NO" },
    planRounds: [
      {
        // dayLabel: { type: String, required: true },
        // dayDate: { type: String, required: true }, // e.g. "Jan 14"
        rounds: [
          {
            title: { type: String, required: true },
            duration: { type: Number },
            set: { type: Number },
            // time: { type: Number, required: true },
            // Not required for coach-created plans (coaches may use a YouTube link instead)
            animation: { type: String },
            reps: { type: Number },
            restBetweenSet: { type: Number, required: true },
            instruction: { type: String, required: true },
            commonMistakesToAvoid: [String],
            youtubeLink: {type: String},
            image: { imageUrl: { type: String }, publicId: { type: String } },
            workoutExerciseType: {type: String, required: true, enum: ["time", "set-reps"]},
            breathingTips: [String],
            focusArea: [{value: String, impact: String}],
            status: {
              type: String,
              required: true,
              enum: ["completed", "in-progress", "not-started"],
              default: "in-progress",
            },
          },
        ],
      },
    ],
    ratings: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        rating: { type: Number, min: 1, max: 5, required: true },
        review: { type: String },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    averageRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },
    durationInDays: { type: Number, default: 0 },
    numberOfUsers: { type: Number, default: 0 },
    // Ownership: admin-created plans are public; coach-created plans are
    // private to the coach and the clients they are assigned to.
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    creatorType: { type: String, enum: ["admin", "coach"], default: "admin" },
    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "public",
    },
    assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

WorkoutPlanSchema.index({ createdBy: 1, creatorType: 1 });

const WorkoutPlanModel = mongoose.model("WorkoutPlan", WorkoutPlanSchema);
module.exports = WorkoutPlanModel;
