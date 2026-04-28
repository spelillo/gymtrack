import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, jsonb, boolean, real, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  profileImage: text("profile_image"),
  streak: integer("streak").default(0),
  dateOfBirth: text("date_of_birth"), // Date string in YYYY-MM-DD format
  // Biometrics
  sex: text("sex", { enum: ["M", "F"] }),
  height: integer("height"), // in cm
  weight: real("weight"), // in lbs
  age: integer("age"),
  // Social features
  interests: jsonb("interests").$type<string[]>().default([]), // Running, Extreme Lifting, Dieting Goals, Getting Started, Athletes, Recovery
  postPrivacy: text("post_privacy", { enum: ["global", "friends"] }).default("global"), // default post privacy preference
  // Stripe subscription fields
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  paypalSubscriptionId: text("paypal_subscription_id"),
  subscriptionStatus: text("subscription_status").default("trial"), // trial, inactive, active, past_due, canceled
  planType: text("plan_type").default("standard"), // standard, standard_ai
  trialEndsAt: timestamp("trial_ends_at"), // When their free trial expires
  // Referral system  
  referralCode: text("referral_code"), // User's unique referral code (will be unique when generated)
  referredByCode: text("referred_by_code"), // Code used when they signed up
  referralsUsedThisMonth: integer("referrals_used_this_month").default(0), // Track monthly usage
  lastReferralResetDate: timestamp("last_referral_reset_date").defaultNow(),
  // Contact info for password recovery
  email: text("email"), // Optional email for password recovery
  recoveryId: text("recovery_id"), // Unique recovery ID for password reset
  createdAt: timestamp("created_at").defaultNow(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const exercises = pgTable("exercises", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  category: text("category").notNull(), // weightlifting, cardio, functional, stretch-recovery
  exerciseType: text("exercise_type").notNull().default("weights"), // weights, cardio, stretch - determines what fields to track
  muscleGroups: jsonb("muscle_groups").$type<string[]>().notNull(),
  instructions: text("instructions"),
  equipment: text("equipment"),
  userId: text("user_id").references(() => users.id), // null for system exercises, user_id for custom exercises
  createdAt: timestamp("created_at").defaultNow(),
});

export const workoutPlans = pgTable("workout_plans", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  exercises: jsonb("exercises").$type<{exerciseId: string, sets: number, reps: number, weight?: number}[]>().notNull(),
  estimatedDuration: integer("estimated_duration"), // in minutes
  difficulty: text("difficulty"), // beginner, intermediate, advanced
  createdAt: timestamp("created_at").defaultNow(),
});

export const workoutSessions = pgTable("workout_sessions", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  username: text("username").notNull(), // Denormalized username for easier querying
  planId: text("plan_id").references(() => workoutPlans.id),
  name: text("name").notNull(),
  startTime: timestamp("start_time").notNull(),
  startTimeEt: timestamp("start_time_et"), // Eastern time
  endTime: timestamp("end_time"),
  endTimeEt: timestamp("end_time_et"), // Eastern time
  totalDuration: integer("total_duration"), // in seconds
  durationMins: real("duration_mins"), // derived from total_duration / 60
  exercises: jsonb("exercises").$type<{
    exerciseId: string,
    name: string,
    exerciseType: string, // 'weights', 'cardio', 'stretch' - determines tracking fields
    sets: {
      setNumber: number,
      reps?: number, // For weights and stretch exercises
      weight?: number, // For weights exercises
      duration?: number, // For cardio and stretch exercises in seconds
      distance?: number, // For cardio exercises in miles/km
      restTime?: number,
      completed: boolean
    }[]
  }[]>().notNull(),
  isActive: boolean("is_active").default(false),
  // GPS tracking fields for cardio workouts
  gpsData: jsonb("gps_data").$type<{
    points: Array<{
      latitude: number;
      longitude: number;
      timestamp: number;
      accuracy?: number;
      altitude?: number;
      speed?: number;
    }>;
    distance?: number;
    maxSpeed?: number;
    averageSpeed?: number;
  }>(),
  hasGpsTracking: boolean("has_gps_tracking").default(false),
});

export const scheduledWorkouts = pgTable("scheduled_workouts", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  category: text("category").notNull(),
  scheduledDate: text("scheduled_date").notNull(), // Format: "8/11"
  scheduledDay: text("scheduled_day").notNull(), // Format: "Monday"
  exercises: jsonb("exercises").$type<{
    exerciseId: string,
    name: string,
    exerciseType: string, // 'weights', 'cardio', 'stretch' - determines tracking fields
    sets: {
      setNumber: number,
      reps?: number, // For weights and stretch exercises
      weight?: number, // For weights exercises
      duration?: number, // For cardio and stretch exercises in seconds
      distance?: number, // For cardio exercises in miles/km
      restTime?: number,
      completed: boolean
    }[]
  }[]>().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const userStats = pgTable("user_stats", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  date: timestamp("date").notNull(),
  workoutsCompleted: integer("workouts_completed").default(0),
  totalDuration: integer("total_duration").default(0), // in seconds
  personalRecords: integer("personal_records").default(0),
});

export const goals = pgTable("goals", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description"),
  type: text("type").notNull(), // weight_loss, weight_gain, strength
  category: text("category").notNull(), // fitness, strength, cardio, flexibility
  targetValue: real("target_value"), // target weight, time, reps, etc.
  currentValue: real("current_value").default(0),
  startingValue: real("starting_value"), // starting weight/value for weight loss goals
  unit: text("unit"), // lbs, kg, minutes, seconds, reps, etc.
  deadline: timestamp("deadline"),
  status: text("status").default("active"), // active, completed, paused, cancelled
  priority: text("priority").default("medium"), // low, medium, high
  // Specific goal configurations
  exerciseId: text("exercise_id").references(() => exercises.id), // for exercise-specific goals
  targetExerciseWeight: real("target_exercise_weight"), // for strength goals
  targetTime: integer("target_time"), // in seconds for time-based goals
  targetDistance: real("target_distance"), // for distance goals
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Goal-Exercise relationships for supporting exercises
export const goalExercises = pgTable("goal_exercises", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  goalId: text("goal_id").notNull().references(() => goals.id, { onDelete: 'cascade' }),
  exerciseId: text("exercise_id").notNull().references(() => exercises.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Personal Records table
export const personalRecords = pgTable("personal_records", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  exerciseName: text("exercise_name").notNull(),
  exerciseType: text("exercise_type").notNull(), // weights, cardio, stretch - determines which fields are relevant
  // Fields for weights exercises
  weight: real("weight"), // Maximum weight achieved (for weights exercises)
  reps: integer("reps"), // Number of reps (for weights and stretch exercises)
  // Fields for cardio exercises  
  duration: integer("duration"), // Time in seconds (for cardio and stretch exercises)
  distance: real("distance"), // Distance in miles/km (for cardio exercises)
  // Metadata
  achievedAt: timestamp("achieved_at").notNull(),
  workoutSessionId: text("workout_session_id").references(() => workoutSessions.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertExerciseSchema = createInsertSchema(exercises).omit({
  id: true,
  createdAt: true,
});

export const insertWorkoutPlanSchema = createInsertSchema(workoutPlans).omit({
  id: true,
}).extend({
  createdAt: z.date().optional(),
});

export const insertWorkoutSessionSchema = createInsertSchema(workoutSessions).omit({
  id: true,
  username: true, // Username populated automatically from user context
  startTimeEt: true, // Auto-calculated from startTime
  endTimeEt: true, // Auto-calculated from endTime  
  durationMins: true, // Auto-calculated from totalDuration
});

export const insertScheduledWorkoutSchema = createInsertSchema(scheduledWorkouts).omit({
  id: true,
  createdAt: true,
});

export const insertUserStatsSchema = createInsertSchema(userStats).omit({
  id: true,
});

export const insertPersonalRecordSchema = createInsertSchema(personalRecords).omit({
  id: true,
  createdAt: true,
});

// Social Posts
export const posts = pgTable("posts", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  type: text("type").notNull(), // text, workout, tip, image, video
  tags: jsonb("tags").$type<string[]>().default([]), // Interest tags from user's interests
  privacy: text("privacy", { enum: ["global", "friends"] }).default("global"),
  // Optional workout data when sharing workouts
  workoutSessionId: text("workout_session_id").references(() => workoutSessions.id),
  // Image/video URLs when applicable
  mediaUrl: text("media_url"),
  // Engagement metrics
  likesCount: integer("likes_count").default(0),
  commentsCount: integer("comments_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// User follows/friendships
export const follows = pgTable("follows", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  followerId: text("follower_id").notNull().references(() => users.id),
  followingId: text("following_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Post likes
export const postLikes = pgTable("post_likes", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  postId: text("post_id").notNull().references(() => posts.id),
  userId: text("user_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Post comments
export const postComments = pgTable("post_comments", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  postId: text("post_id").notNull().references(() => posts.id),
  userId: text("user_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas for social tables
export const insertPostSchema = createInsertSchema(posts).omit({
  id: true,
  createdAt: true,
  likesCount: true,
  commentsCount: true,
});

export const insertFollowSchema = createInsertSchema(follows).omit({
  id: true,
  createdAt: true,
});

export const insertPostLikeSchema = createInsertSchema(postLikes).omit({
  id: true,
  createdAt: true,
});

export const insertPostCommentSchema = createInsertSchema(postComments).omit({
  id: true,
  createdAt: true,
});

export const insertGoalSchema = createInsertSchema(goals).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertGoalExerciseSchema = createInsertSchema(goalExercises).omit({
  id: true,
  createdAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertExercise = z.infer<typeof insertExerciseSchema>;
export type Exercise = typeof exercises.$inferSelect;
export type InsertWorkoutPlan = z.infer<typeof insertWorkoutPlanSchema>;
export type WorkoutPlan = typeof workoutPlans.$inferSelect;
export type InsertWorkoutSession = z.infer<typeof insertWorkoutSessionSchema>;
export type WorkoutSession = typeof workoutSessions.$inferSelect;
export type InsertScheduledWorkout = z.infer<typeof insertScheduledWorkoutSchema>;
export type ScheduledWorkout = typeof scheduledWorkouts.$inferSelect;
export type InsertUserStats = z.infer<typeof insertUserStatsSchema>;
export type UserStats = typeof userStats.$inferSelect;
export type InsertGoal = z.infer<typeof insertGoalSchema>;
export type Goal = typeof goals.$inferSelect;
export type InsertGoalExercise = z.infer<typeof insertGoalExerciseSchema>;
export type GoalExercise = typeof goalExercises.$inferSelect;
export type InsertPersonalRecord = z.infer<typeof insertPersonalRecordSchema>;
export type PersonalRecord = typeof personalRecords.$inferSelect;

// Social types
export type InsertPost = z.infer<typeof insertPostSchema>;
export type Post = typeof posts.$inferSelect;
export type InsertFollow = z.infer<typeof insertFollowSchema>;
export type Follow = typeof follows.$inferSelect;
export type InsertPostLike = z.infer<typeof insertPostLikeSchema>;
export type PostLike = typeof postLikes.$inferSelect;
export type InsertPostComment = z.infer<typeof insertPostCommentSchema>;
export type PostComment = typeof postComments.$inferSelect;

// Referral system
export const referralRedemptions = pgTable("referral_redemptions", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  referrerId: text("referrer_id").notNull().references(() => users.id), // User who owns the referral code
  newUserId: text("new_user_id").notNull().references(() => users.id), // User who used the code
  referralCode: text("referral_code").notNull(),
  rewardGranted: boolean("reward_granted").default(false), // Whether both users got their reward
  // Track IP/device for abuse prevention while allowing multiple uses over time
  userIdentifier: text("user_identifier"), // Could be email, IP, or device fingerprint
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReferralRedemptionSchema = createInsertSchema(referralRedemptions).omit({
  id: true,
  createdAt: true,
});

export type InsertReferralRedemption = z.infer<typeof insertReferralRedemptionSchema>;
export type ReferralRedemption = typeof referralRedemptions.$inferSelect;

// Password reset tokens
export const passwordResets = pgTable("password_resets", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPasswordResetSchema = createInsertSchema(passwordResets).omit({
  id: true,
  createdAt: true,
});

export type InsertPasswordReset = z.infer<typeof insertPasswordResetSchema>;
export type PasswordReset = typeof passwordResets.$inferSelect;

// Friend relationships table
export const friendships = pgTable("friendships", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  friendId: text("friend_id").notNull().references(() => users.id),
  status: text("status", { enum: ["pending", "accepted"] }).notNull().default("pending"),
  requestedBy: text("requested_by").notNull().references(() => users.id), // Who sent the friend request
  createdAt: timestamp("created_at").defaultNow(),
  acceptedAt: timestamp("accepted_at"),
});

export const insertFriendshipSchema = createInsertSchema(friendships).omit({
  id: true,
  createdAt: true,
  acceptedAt: true,
});

export type InsertFriendship = z.infer<typeof insertFriendshipSchema>;
export type Friendship = typeof friendships.$inferSelect;

// Weekly Workout Plans - for pre-planning weekly workouts
export const weeklyWorkoutPlans = pgTable("weekly_workout_plans", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull().references(() => users.id),
  name: text("name").notNull().default("My Weekly Plan"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Day templates for weekly plans (0=Sunday, 6=Saturday)
// Each day is now scoped to a specific week via weekStartDate
export const weeklyPlanDays = pgTable("weekly_plan_days", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  weeklyPlanId: text("weekly_plan_id").notNull().references(() => weeklyWorkoutPlans.id, { onDelete: 'cascade' }),
  weekStartDate: text("week_start_date").notNull().default(""), // ISO date of the Sunday of that week (e.g., "2025-01-05")
  dayOfWeek: integer("day_of_week").notNull(), // 0=Sunday, 1=Monday, etc.
  title: text("title"), // Optional title like "Push Day", "Leg Day"
  isRestDay: boolean("is_rest_day").default(false),
  exercises: jsonb("exercises").$type<{
    exerciseId: string,
    name: string,
    exerciseType: string,
    sets: {
      setNumber: number,
      reps?: number,
      weight?: number,
      duration?: number,
      distance?: number,
      restTime?: number,
      completed: boolean
    }[]
  }[]>().default([]),
  createdAt: timestamp("created_at").defaultNow(),
});

// Track completions for the current week
export const weeklyPlanCompletions = pgTable("weekly_plan_completions", {
  id: text("id").primaryKey().default(sql`gen_random_uuid()`),
  weeklyPlanId: text("weekly_plan_id").notNull().references(() => weeklyWorkoutPlans.id, { onDelete: 'cascade' }),
  userId: text("user_id").notNull().references(() => users.id),
  weekStartDate: text("week_start_date").notNull(), // ISO date of the Sunday of that week
  dayOfWeek: integer("day_of_week").notNull(), // 0-6
  sessionId: text("session_id").references(() => workoutSessions.id), // Link to actual workout session
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWeeklyWorkoutPlanSchema = createInsertSchema(weeklyWorkoutPlans).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertWeeklyPlanDaySchema = createInsertSchema(weeklyPlanDays).omit({
  id: true,
  createdAt: true,
});

export const insertWeeklyPlanCompletionSchema = createInsertSchema(weeklyPlanCompletions).omit({
  id: true,
  createdAt: true,
});

export type InsertWeeklyWorkoutPlan = z.infer<typeof insertWeeklyWorkoutPlanSchema>;
export type WeeklyWorkoutPlan = typeof weeklyWorkoutPlans.$inferSelect;
export type InsertWeeklyPlanDay = z.infer<typeof insertWeeklyPlanDaySchema>;
export type WeeklyPlanDay = typeof weeklyPlanDays.$inferSelect;
export type InsertWeeklyPlanCompletion = z.infer<typeof insertWeeklyPlanCompletionSchema>;
export type WeeklyPlanCompletion = typeof weeklyPlanCompletions.$inferSelect;

// Available interests for users
export const AVAILABLE_INTERESTS = [
  "Running",
  "Extreme Lifting", 
  "Dieting Goals",
  "Getting Started",
  "Athletes", 
  "Recovery"
] as const;

export type UserInterest = typeof AVAILABLE_INTERESTS[number];
