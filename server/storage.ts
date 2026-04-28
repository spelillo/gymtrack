import { 
  type User, 
  type InsertUser, 
  type Exercise, 
  type InsertExercise,
  type WorkoutPlan,
  type InsertWorkoutPlan,
  type WorkoutSession,
  type InsertWorkoutSession,
  type ScheduledWorkout,
  type InsertScheduledWorkout,
  type UserStats,
  type InsertUserStats,
  type Goal,
  type InsertGoal,
  type GoalExercise,
  type InsertGoalExercise,
  type Post,
  type InsertPost,
  type Follow,
  type InsertFollow,
  type PostLike,
  type InsertPostLike,
  type PostComment,
  type InsertPostComment,
  type ReferralRedemption,
  type InsertReferralRedemption,
  type PasswordReset,
  type InsertPasswordReset,
  type PersonalRecord,
  type InsertPersonalRecord,
  type Friendship,
  type InsertFriendship
} from "@shared/schema";
import { randomUUID } from "crypto";
import bcrypt from 'bcrypt';
import { db } from './db';
import { users, workoutPlans, exercises, workoutSessions, scheduledWorkouts, userStats, goals, goalExercises, posts, follows, postLikes, postComments, referralRedemptions, passwordResets, personalRecords, passwordResetTokens, friendships, weeklyWorkoutPlans, weeklyPlanDays, weeklyPlanCompletions } from '@shared/schema';
import { eq, and, or, gt, desc, ne, ilike, inArray, sql, isNull } from 'drizzle-orm';

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByEmailAndDOB(email: string, dateOfBirth: string): Promise<User | undefined>;
  getUserByRecoveryId(recoveryId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  updateUserStripeInfo(userId: string, stripeCustomerId: string, stripeSubscriptionId: string): Promise<User | undefined>;
  updateUserSubscriptionStatus(userId: string, status: string, planType: string): Promise<User | undefined>;
  updateUserOriginalPassword(userId: string, encryptedPassword: string): Promise<User | undefined>;
  updateUserProfileImage(userId: string, profileImagePath: string): Promise<void>;
  
  // Password reset operations
  createPasswordResetToken(reset: { userId: string; token: string; expiresAt: string }): Promise<any>;
  getPasswordResetToken(token: string): Promise<any | undefined>;
  deletePasswordResetToken(token: string): Promise<boolean>;
  
  // Exercise operations
  getExercises(): Promise<Exercise[]>;
  getExercisesByCategory(category: string): Promise<Exercise[]>;
  getExercise(id: string): Promise<Exercise | undefined>;
  createExercise(exercise: InsertExercise): Promise<Exercise>;
  getUserCustomExercises(userId: string): Promise<Exercise[]>;
  
  // Workout plan operations
  getWorkoutPlans(): Promise<WorkoutPlan[]>;
  getWorkoutPlansByCategory(category: string): Promise<WorkoutPlan[]>;
  getWorkoutPlan(id: string): Promise<WorkoutPlan | undefined>;
  createWorkoutPlan(plan: InsertWorkoutPlan): Promise<WorkoutPlan>;
  
  // Workout session operations
  getWorkoutSessions(userId: string): Promise<WorkoutSession[]>;
  getActiveWorkoutSession(userId: string): Promise<WorkoutSession | undefined>;
  getWorkoutSession(id: string): Promise<WorkoutSession | undefined>;
  createWorkoutSession(session: InsertWorkoutSession): Promise<WorkoutSession>;
  updateWorkoutSession(id: string, updates: Partial<WorkoutSession>): Promise<WorkoutSession | undefined>;
  deleteWorkoutSession(id: string): Promise<boolean>;
  updateWorkoutSessionGps(sessionId: string, gpsData: {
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
  }): Promise<WorkoutSession | undefined>;
  
  // Scheduled workout operations
  getScheduledWorkouts(userId: string): Promise<ScheduledWorkout[]>;
  getScheduledWorkout(id: string): Promise<ScheduledWorkout | undefined>;
  createScheduledWorkout(scheduledWorkout: InsertScheduledWorkout): Promise<ScheduledWorkout>;
  deleteScheduledWorkout(id: string): Promise<boolean>;
  
  // User stats operations
  getUserStats(userId: string): Promise<UserStats[]>;
  createUserStats(stats: InsertUserStats): Promise<UserStats>;
  updateUserStats(id: string, updates: Partial<UserStats>): Promise<UserStats | undefined>;
  
  // Goal operations
  getUserGoals(userId: string): Promise<Goal[]>;
  getGoal(id: string): Promise<Goal | undefined>;
  createGoal(goal: InsertGoal): Promise<Goal>;
  updateGoal(id: string, updates: Partial<Goal>): Promise<Goal | undefined>;
  deleteGoal(id: string): Promise<boolean>;
  
  // Goal exercise relationships
  getGoalExercises(goalId: string): Promise<Exercise[]>;
  addGoalExercise(goalExercise: InsertGoalExercise): Promise<GoalExercise>;
  removeGoalExercise(goalId: string, exerciseId: string): Promise<boolean>;
  
  // Social operations
  // Posts
  getPosts(limit?: number): Promise<Post[]>;
  getUserPosts(userId: string): Promise<Post[]>;
  getUserPostsWithUserInfo(userId: string): Promise<any[]>;
  getFriendsPosts(userId: string): Promise<Post[]>;
  getGlobalFeedPosts(userInterests: string[]): Promise<Post[]>;
  getPost(id: string): Promise<Post | undefined>;
  createPost(post: InsertPost): Promise<Post>;
  updatePost(id: string, updates: Partial<Post>): Promise<Post | undefined>;
  deletePost(id: string): Promise<boolean>;
  
  // Follows
  getFollows(userId: string): Promise<Follow[]>;
  getFollowers(userId: string): Promise<Follow[]>;
  createFollow(follow: InsertFollow): Promise<Follow>;
  deleteFollow(followerId: string, followingId: string): Promise<boolean>;
  isFollowing(followerId: string, followingId: string): Promise<boolean>;
  
  // Post interactions
  getPostLikes(postId: string): Promise<PostLike[]>;
  createPostLike(like: InsertPostLike): Promise<PostLike>;
  deletePostLike(postId: string, userId: string): Promise<boolean>;
  getPostComments(postId: string): Promise<PostComment[]>;
  createPostComment(comment: InsertPostComment): Promise<PostComment>;
  deletePostComment(id: string): Promise<boolean>;
  
  // Referral system
  getUserByReferralCode(code: string): Promise<User | undefined>;
  createReferralRedemption(redemption: InsertReferralRedemption): Promise<ReferralRedemption>;
  getUserReferrals(userId: string): Promise<ReferralRedemption[]>;
  updateUserTrialPeriod(userId: string, trialEndsAt: Date): Promise<User | undefined>;
  generateUserReferralCode(userId: string): Promise<string>;
  generateUserRecoveryId(userId: string): Promise<string>;
  grantReferralReward(referralCode: string, newUserId: string): Promise<void>;
  
  // Personal records
  getPersonalRecord(userId: string, exerciseName: string): Promise<PersonalRecord | undefined>;
  getUserPersonalRecords(userId: string): Promise<PersonalRecord[]>;
  createOrUpdatePersonalRecord(record: InsertPersonalRecord): Promise<PersonalRecord>;

  // Friends operations
  searchUsers(query: string, currentUserId: string): Promise<User[]>;
  sendFriendRequest(userId: string, friendId: string): Promise<Friendship>;
  getFriendRequests(userId: string): Promise<Array<Friendship & {username: string}>>;
  acceptFriendRequest(requestId: string): Promise<Friendship>;
  declineFriendRequest(requestId: string): Promise<boolean>;
  getFriends(userId: string): Promise<Array<{id: string, username: string, profileImage?: string, createdAt: string}>>;
  removeFriend(userId: string, friendId: string): Promise<boolean>;
  getFriendsFeed(userId: string): Promise<WorkoutSession[]>;
  areFriends(userId: string, friendId: string): Promise<boolean>;
  getUserStats(userId: string): Promise<{
    totalWorkouts: number;
    totalMinutes: number;
    weightVolume: number;
  }>;
  
  // Account deletion
  deleteUserCascade(userId: string): Promise<boolean>;
  
  // Weekly workout plans
  getWeeklyPlan(userId: string): Promise<any | undefined>;
  createWeeklyPlan(userId: string, name?: string): Promise<any>;
  updateWeeklyPlan(planId: string, updates: any): Promise<any | undefined>;
  deleteWeeklyPlan(planId: string): Promise<boolean>;
  
  // Weekly plan days
  getWeeklyPlanDays(weeklyPlanId: string): Promise<any[]>;
  getWeeklyPlanDay(weeklyPlanId: string, dayOfWeek: number): Promise<any | undefined>;
  createOrUpdateWeeklyPlanDay(dayData: any): Promise<any>;
  deleteWeeklyPlanDay(dayId: string): Promise<boolean>;
  
  // Weekly plan completions
  getWeeklyPlanCompletions(userId: string, weekStartDate: string): Promise<any[]>;
  markDayComplete(weeklyPlanId: string, userId: string, weekStartDate: string, dayOfWeek: number, sessionId?: string): Promise<any>;
  unmarkDayComplete(weeklyPlanId: string, userId: string, weekStartDate: string, dayOfWeek: number): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByEmailAndDOB(email: string, dateOfBirth: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(
      and(eq(users.email, email), eq(users.dateOfBirth, dateOfBirth))
    );
    return user || undefined;
  }

  async getUserByRecoveryId(recoveryId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.recoveryId, recoveryId));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const userData = {
      ...insertUser,
      interests: insertUser.interests || ([] as string[])
    };
    
    const [user] = await db
      .insert(users)
      .values([userData])
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async updateUserStripeInfo(userId: string, stripeCustomerId: string, stripeSubscriptionId: string): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ 
        stripeCustomerId, 
        stripeSubscriptionId,
        subscriptionStatus: 'active'
      })
      .where(eq(users.id, userId))
      .returning();
    return user || undefined;
  }

  async updateUserSubscriptionStatus(userId: string, status: string, planType: string): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ 
        subscriptionStatus: status,
        planType: planType
      })
      .where(eq(users.id, userId))
      .returning();
    return user || undefined;
  }

  async updateUserOriginalPassword(userId: string, encryptedPassword: string): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ 
        profileImage: encryptedPassword // Using profileImage field to store encrypted password temporarily
      })
      .where(eq(users.id, userId))
      .returning();
    return user || undefined;
  }

  async updateUserProfileImage(userId: string, profileImagePath: string): Promise<void> {
    await db
      .update(users)
      .set({ profileImage: profileImagePath })
      .where(eq(users.id, userId));
  }

  // Password reset methods
  async createPasswordResetToken(reset: { userId: string; token: string; expiresAt: string }): Promise<any> {
    const [resetToken] = await db
      .insert(passwordResetTokens)
      .values({
        userId: reset.userId,
        token: reset.token,
        expiresAt: new Date(reset.expiresAt)
      })
      .returning();
    return resetToken;
  }

  async getPasswordResetToken(token: string): Promise<any | undefined> {
    const [reset] = await db.select().from(passwordResetTokens).where(eq(passwordResetTokens.token, token));
    return reset || undefined;
  }

  async deletePasswordResetToken(token: string): Promise<boolean> {
    const result = await db
      .delete(passwordResetTokens)
      .where(eq(passwordResetTokens.token, token))
      .returning();
    return result.length > 0;
  }

  // Exercise methods
  async getExercises(): Promise<Exercise[]> {
    // Only return system exercises (not custom user exercises)
    return await db.select().from(exercises).where(isNull(exercises.userId));
  }

  async getExercisesByCategory(category: string): Promise<Exercise[]> {
    // Only return system exercises (not custom user exercises) for the specified category
    return await db.select().from(exercises).where(and(eq(exercises.category, category), isNull(exercises.userId)));
  }

  async getExercise(id: string): Promise<Exercise | undefined> {
    const [exercise] = await db.select().from(exercises).where(eq(exercises.id, id));
    return exercise || undefined;
  }

  async createExercise(insertExercise: InsertExercise): Promise<Exercise> {
    const [exercise] = await db
      .insert(exercises)
      .values(insertExercise as any)
      .returning();
    return exercise;
  }

  async getUserCustomExercises(userId: string): Promise<Exercise[]> {
    return await db.select().from(exercises).where(eq(exercises.userId, userId));
  }

  // Workout Plan methods
  async getWorkoutPlans(): Promise<WorkoutPlan[]> {
    return await db.select().from(workoutPlans);
  }

  async getWorkoutPlansByCategory(category: string): Promise<WorkoutPlan[]> {
    return await db.select().from(workoutPlans).where(eq(workoutPlans.category, category));
  }

  async getWorkoutPlan(id: string): Promise<WorkoutPlan | undefined> {
    const [plan] = await db.select().from(workoutPlans).where(eq(workoutPlans.id, id));
    return plan || undefined;
  }

  async createWorkoutPlan(insertPlan: InsertWorkoutPlan): Promise<WorkoutPlan> {
    const [plan] = await db
      .insert(workoutPlans)
      .values(insertPlan as any)
      .returning();
    return plan;
  }

  // Workout Session methods
  async getWorkoutSessions(userId: string): Promise<WorkoutSession[]> {
    return await db.select().from(workoutSessions).where(eq(workoutSessions.userId, userId));
  }

  async getActiveWorkoutSession(userId: string): Promise<WorkoutSession | undefined> {
    const [session] = await db.select().from(workoutSessions).where(
      and(eq(workoutSessions.userId, userId), eq(workoutSessions.isActive, true))
    );
    return session || undefined;
  }

  async getWorkoutSession(id: string): Promise<WorkoutSession | undefined> {
    const [session] = await db.select().from(workoutSessions).where(eq(workoutSessions.id, id));
    return session || undefined;
  }

  async createWorkoutSession(insertSession: InsertWorkoutSession): Promise<WorkoutSession> {
    // Deactivate any existing active sessions for this user
    if (insertSession.isActive) {
      await db
        .update(workoutSessions)
        .set({ isActive: false })
        .where(and(
          eq(workoutSessions.userId, insertSession.userId),
          eq(workoutSessions.isActive, true)
        ));
    }

    const [session] = await db
      .insert(workoutSessions)
      .values(insertSession as any)
      .returning();
    return session;
  }

  async updateWorkoutSession(id: string, updates: Partial<WorkoutSession>): Promise<WorkoutSession | undefined> {
    const [session] = await db
      .update(workoutSessions)
      .set(updates)
      .where(eq(workoutSessions.id, id))
      .returning();
    return session || undefined;
  }

  async deleteWorkoutSession(id: string): Promise<boolean> {
    const result = await db
      .delete(workoutSessions)
      .where(eq(workoutSessions.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async updateWorkoutSessionGps(sessionId: string, gpsData: {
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
  }): Promise<WorkoutSession | undefined> {
    const [session] = await db
      .update(workoutSessions)
      .set({
        gpsData,
        hasGpsTracking: true
      })
      .where(eq(workoutSessions.id, sessionId))
      .returning();
    return session || undefined;
  }

  // User Stats methods
  async getUserStatsRecords(userId: string): Promise<UserStats[]> {
    return await db.select().from(userStats).where(eq(userStats.userId, userId));
  }

  async createUserStats(insertStats: InsertUserStats): Promise<UserStats> {
    const [stats] = await db
      .insert(userStats)
      .values([insertStats])
      .returning();
    return stats;
  }

  async updateUserStats(id: string, updates: Partial<UserStats>): Promise<UserStats | undefined> {
    const [stats] = await db
      .update(userStats)
      .set(updates)
      .where(eq(userStats.id, id))
      .returning();
    return stats || undefined;
  }

  // Goal methods
  async getUserGoals(userId: string): Promise<Goal[]> {
    return await db.select().from(goals).where(eq(goals.userId, userId));
  }

  async getGoal(id: string): Promise<Goal | undefined> {
    const [goal] = await db.select().from(goals).where(eq(goals.id, id));
    return goal || undefined;
  }

  async createGoal(insertGoal: InsertGoal): Promise<Goal> {
    const [goal] = await db
      .insert(goals)
      .values([insertGoal])
      .returning();
    return goal;
  }

  async updateGoal(id: string, updates: Partial<Goal>): Promise<Goal | undefined> {
    const [goal] = await db
      .update(goals)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(goals.id, id))
      .returning();
    return goal || undefined;
  }

  async deleteGoal(id: string): Promise<boolean> {
    const result = await db
      .delete(goals)
      .where(eq(goals.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Goal Exercise methods
  async getGoalExercises(goalId: string): Promise<Exercise[]> {
    const result = await db
      .select({
        id: exercises.id,
        userId: exercises.userId,
        name: exercises.name,
        category: exercises.category,
        muscleGroups: exercises.muscleGroups,
        equipment: exercises.equipment,
        instructions: exercises.instructions,
        createdAt: exercises.createdAt
      })
      .from(goalExercises)
      .innerJoin(exercises, eq(goalExercises.exerciseId, exercises.id))
      .where(eq(goalExercises.goalId, goalId));
    
    return result;
  }

  async addGoalExercise(insertGoalExercise: InsertGoalExercise): Promise<GoalExercise> {
    const [goalExercise] = await db
      .insert(goalExercises)
      .values([insertGoalExercise])
      .returning();
    return goalExercise;
  }

  async removeGoalExercise(goalId: string, exerciseId: string): Promise<boolean> {
    const result = await db
      .delete(goalExercises)
      .where(and(eq(goalExercises.goalId, goalId), eq(goalExercises.exerciseId, exerciseId)));
    return (result.rowCount ?? 0) > 0;
  }

  // Social methods - Posts
  async getPosts(limit = 50): Promise<Post[]> {
    return await db.select().from(posts).limit(limit).orderBy(posts.createdAt);
  }

  async getUserPosts(userId: string): Promise<Post[]> {
    return await db.select().from(posts).where(eq(posts.userId, userId)).orderBy(posts.createdAt);
  }

  // Get posts with user info for feed display
  async getUserPostsWithUserInfo(userId: string): Promise<any[]> {
    const result = await db
      .select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        type: posts.type,
        tags: posts.tags,
        privacy: posts.privacy,
        workoutSessionId: posts.workoutSessionId,
        mediaUrl: posts.mediaUrl,
        likesCount: posts.likesCount,
        commentsCount: posts.commentsCount,
        createdAt: posts.createdAt,
        username: users.username,
        profileImage: users.profileImage,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.id))
      .where(eq(posts.userId, userId))
      .orderBy(posts.createdAt);
    return result;
  }

  async getFriendsPosts(userId: string): Promise<Post[]> {
    // Get posts from friends (mutual friendship required for 'friends' privacy posts)
    // First get all accepted friend IDs
    const friendIds = await db
      .select({ friendId: friendships.friendId })
      .from(friendships)
      .where(
        and(
          eq(friendships.userId, userId),
          eq(friendships.status, "accepted")
        )
      );
    
    const friendIdList = friendIds.map(f => f.friendId);
    
    if (friendIdList.length === 0) {
      return []; // No friends, no friends posts
    }
    
    // Get posts from friends that are either:
    // 1. 'global' privacy (visible to all followers)
    // 2. 'friends' privacy (only visible to actual friends)
    const friendPosts = await db
      .select({
        id: posts.id,
        userId: posts.userId,
        content: posts.content,
        type: posts.type,
        tags: posts.tags,
        privacy: posts.privacy,
        workoutSessionId: posts.workoutSessionId,
        mediaUrl: posts.mediaUrl,
        likesCount: posts.likesCount,
        commentsCount: posts.commentsCount,
        createdAt: posts.createdAt,
        username: users.username,
        profileImage: users.profileImage,
      })
      .from(posts)
      .innerJoin(users, eq(posts.userId, users.id))
      .where(
        and(
          inArray(posts.userId, friendIdList),
          or(
            eq(posts.privacy, 'global'),
            eq(posts.privacy, 'friends')
          )
        )
      )
      .orderBy(desc(posts.createdAt));
    return friendPosts;
  }

  async getGlobalFeedPosts(userInterests: string[]): Promise<Post[]> {
    if (userInterests.length === 0) return [];
    
    // Get posts that have tags matching user's interests and are set to global privacy
    const globalPosts = await db
      .select()
      .from(posts)
      .where(eq(posts.privacy, 'global'))
      .orderBy(posts.createdAt);
    
    // Filter posts that have at least one tag matching user interests
    return globalPosts.filter(post => 
      post.tags && Array.isArray(post.tags) && 
      post.tags.some(tag => userInterests.includes(tag))
    );
  }

  async getPost(id: string): Promise<Post | undefined> {
    const [post] = await db.select().from(posts).where(eq(posts.id, id));
    return post || undefined;
  }

  async createPost(insertPost: InsertPost): Promise<Post> {
    const postData = {
      ...insertPost,
      tags: insertPost.tags || ([] as string[])
    };
    
    const [post] = await db
      .insert(posts)
      .values([postData])
      .returning();
    return post;
  }

  async updatePost(id: string, updates: Partial<Post>): Promise<Post | undefined> {
    const [post] = await db
      .update(posts)
      .set(updates)
      .where(eq(posts.id, id))
      .returning();
    return post || undefined;
  }

  async deletePost(id: string): Promise<boolean> {
    const result = await db
      .delete(posts)
      .where(eq(posts.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Social methods - Follows
  async getFollows(userId: string): Promise<Follow[]> {
    return await db.select().from(follows).where(eq(follows.followerId, userId));
  }

  async getFollowers(userId: string): Promise<Follow[]> {
    return await db.select().from(follows).where(eq(follows.followingId, userId));
  }

  async createFollow(insertFollow: InsertFollow): Promise<Follow> {
    const [follow] = await db
      .insert(follows)
      .values([insertFollow])
      .returning();
    return follow;
  }

  async deleteFollow(followerId: string, followingId: string): Promise<boolean> {
    const result = await db
      .delete(follows)
      .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)));
    return (result.rowCount ?? 0) > 0;
  }

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const [follow] = await db
      .select()
      .from(follows)
      .where(and(eq(follows.followerId, followerId), eq(follows.followingId, followingId)));
    return !!follow;
  }

  // Social methods - Post interactions
  async getPostLikes(postId: string): Promise<PostLike[]> {
    return await db.select().from(postLikes).where(eq(postLikes.postId, postId));
  }

  async createPostLike(insertLike: InsertPostLike): Promise<PostLike> {
    const [like] = await db
      .insert(postLikes)
      .values([insertLike])
      .returning();
    return like;
  }

  async deletePostLike(postId: string, userId: string): Promise<boolean> {
    const result = await db
      .delete(postLikes)
      .where(and(eq(postLikes.postId, postId), eq(postLikes.userId, userId)));
    return (result.rowCount ?? 0) > 0;
  }

  async getPostComments(postId: string): Promise<PostComment[]> {
    return await db.select().from(postComments).where(eq(postComments.postId, postId)).orderBy(postComments.createdAt);
  }

  async createPostComment(insertComment: InsertPostComment): Promise<PostComment> {
    const [comment] = await db
      .insert(postComments)
      .values(insertComment)
      .returning();
    return comment;
  }

  async deletePostComment(id: string): Promise<boolean> {
    const result = await db
      .delete(postComments)
      .where(eq(postComments.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Scheduled workout operations
  async getScheduledWorkouts(userId: string): Promise<ScheduledWorkout[]> {
    return await db.select().from(scheduledWorkouts).where(eq(scheduledWorkouts.userId, userId));
  }

  async getScheduledWorkout(id: string): Promise<ScheduledWorkout | undefined> {
    const [scheduledWorkout] = await db.select().from(scheduledWorkouts).where(eq(scheduledWorkouts.id, id));
    return scheduledWorkout;
  }

  async createScheduledWorkout(scheduledWorkout: InsertScheduledWorkout): Promise<ScheduledWorkout> {
    const workoutData = {
      ...scheduledWorkout,
      exercises: scheduledWorkout.exercises || ([] as any[])
    };
    
    const [created] = await db
      .insert(scheduledWorkouts)
      .values([workoutData])
      .returning();
    return created;
  }

  async deleteScheduledWorkout(id: string): Promise<boolean> {
    const result = await db
      .delete(scheduledWorkouts)
      .where(eq(scheduledWorkouts.id, id));
    return (result.rowCount ?? 0) > 0;
  }
  
  // Referral system methods
  async getUserByReferralCode(code: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.referralCode, code));
    return user || undefined;
  }

  async createReferralRedemption(redemption: InsertReferralRedemption): Promise<ReferralRedemption> {
    const [newRedemption] = await db
      .insert(referralRedemptions)
      .values(redemption)
      .returning();
    return newRedemption;
  }

  async getUserReferrals(userId: string): Promise<ReferralRedemption[]> {
    return await db.select().from(referralRedemptions).where(eq(referralRedemptions.referrerId, userId));
  }

  // Check if a user identifier (email/IP) has used a referral code recently (within 1 month)
  async checkReferralCooldown(referralCode: string, userIdentifier: string): Promise<boolean> {
    const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const [recentUse] = await db
      .select()
      .from(referralRedemptions)
      .where(
        and(
          eq(referralRedemptions.referralCode, referralCode),
          eq(referralRedemptions.userIdentifier, userIdentifier),
          gt(referralRedemptions.createdAt, oneMonthAgo)
        )
      )
      .limit(1);
    
    // Returns true if user is in cooldown period (recent use found)
    return !!recentUse;
  }

  async updateUserTrialPeriod(userId: string, trialEndsAt: Date): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ trialEndsAt })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async generateUserReferralCode(userId: string): Promise<string> {
    // Generate a unique 8-character referral code
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    // Check if code already exists and regenerate if needed
    const existingUser = await this.getUserByReferralCode(code);
    if (existingUser) {
      return this.generateUserReferralCode(userId); // Recursively generate new code
    }
    
    // Update user with the new code
    await db
      .update(users)
      .set({ referralCode: code })
      .where(eq(users.id, userId));
    
    return code;
  }

  async generateUserRecoveryId(userId: string): Promise<string> {
    // Generate a unique 16-character recovery ID (same format as current implementation)
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let recoveryId = '';
    for (let i = 0; i < 16; i++) {
      recoveryId += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    // Check if recovery ID already exists and regenerate if needed
    const existingUser = await this.getUserByRecoveryId(recoveryId);
    if (existingUser) {
      return this.generateUserRecoveryId(userId); // Recursively generate new ID
    }
    
    // Update user with the new recovery ID
    await db
      .update(users)
      .set({ recoveryId })
      .where(eq(users.id, userId));
    
    return recoveryId;
  }

  // Personal Records methods
  async getPersonalRecord(userId: string, exerciseName: string): Promise<PersonalRecord | undefined> {
    const [record] = await db
      .select()
      .from(personalRecords)
      .where(
        and(
          eq(personalRecords.userId, userId),
          eq(personalRecords.exerciseName, exerciseName)
        )
      )
      .orderBy(desc(personalRecords.weight))
      .limit(1);
    return record || undefined;
  }

  async getUserPersonalRecords(userId: string): Promise<PersonalRecord[]> {
    // Get only the maximum weight record for each exercise
    const maxWeightSubquery = db
      .select({
        exerciseName: personalRecords.exerciseName,
        maxWeight: sql<number>`MAX(${personalRecords.weight})`.as('max_weight')
      })
      .from(personalRecords)
      .where(eq(personalRecords.userId, userId))
      .groupBy(personalRecords.exerciseName)
      .as('max_weights');

    const result = await db
      .select({
        id: personalRecords.id,
        userId: personalRecords.userId,
        exerciseName: personalRecords.exerciseName,
        weight: personalRecords.weight,
        reps: personalRecords.reps,
        achievedAt: personalRecords.achievedAt,
        workoutSessionId: personalRecords.workoutSessionId,
        createdAt: personalRecords.createdAt
      })
      .from(personalRecords)
      .innerJoin(
        maxWeightSubquery,
        and(
          eq(personalRecords.exerciseName, maxWeightSubquery.exerciseName),
          eq(personalRecords.weight, maxWeightSubquery.maxWeight)
        )
      )
      .where(eq(personalRecords.userId, userId))
      .orderBy(desc(personalRecords.weight));

    return result;
  }

  async createOrUpdatePersonalRecord(record: InsertPersonalRecord): Promise<PersonalRecord> {
    // Check if a record already exists for this user and exercise
    const existingRecord = await this.getPersonalRecord(record.userId, record.exerciseName);
    
    if (existingRecord && record.weight > existingRecord.weight) {
      // Update existing record if new weight is higher
      const [updated] = await db
        .update(personalRecords)
        .set({
          weight: record.weight,
          reps: record.reps,
          achievedAt: record.achievedAt,
          workoutSessionId: record.workoutSessionId
        })
        .where(eq(personalRecords.id, existingRecord.id))
        .returning();
      return updated;
    } else if (!existingRecord) {
      // Create new record if none exists
      const [created] = await db
        .insert(personalRecords)
        .values(record)
        .returning();
      return created;
    } else {
      // Return existing record if new weight is not higher
      return existingRecord;
    }
  }

  async grantReferralReward(referralCode: string, newUserId: string): Promise<void> {
    // Get the user who owns this referral code
    const referrer = await this.getUserByReferralCode(referralCode);
    if (!referrer) {
      throw new Error('Invalid referral code');
    }

    // Get the new user to create identifier
    const newUser = await this.getUser(newUserId);
    if (!newUser) {
      throw new Error('New user not found');
    }

    const userIdentifier = newUser.email || newUser.username;

    // Create referral redemption record
    await this.createReferralRedemption({
      referralCode,
      referrerId: referrer.id,
      newUserId: newUserId,
      userIdentifier,
      rewardGranted: true
    });

    // Award bonus to referrer (could extend their trial, give credits, etc.)
    console.log(`Granted referral reward to ${referrer.username} for referring ${newUser.username}`);
  }

  // Friends methods
  async searchUsers(query: string, currentUserId: string): Promise<User[]> {
    const results = await db
      .select()
      .from(users)
      .where(
        and(
          ilike(users.username, `%${query}%`),
          ne(users.id, currentUserId)
        )
      )
      .limit(10);
    return results;
  }

  async sendFriendRequest(userId: string, friendId: string): Promise<Friendship> {
    // Check if friendship already exists
    const existing = await db
      .select()
      .from(friendships)
      .where(
        and(
          eq(friendships.userId, userId),
          eq(friendships.friendId, friendId)
        )
      );

    if (existing.length > 0) {
      throw new Error("Friend request already exists");
    }

    // Create bidirectional friendship entries
    const [friendship] = await db
      .insert(friendships)
      .values({
        userId,
        friendId,
        requestedBy: userId,
        status: "pending"
      })
      .returning();

    // Also create the reverse entry  
    await db
      .insert(friendships)
      .values({
        userId: friendId,
        friendId: userId,
        requestedBy: userId,
        status: "pending"
      });

    return friendship;
  }

  async getFriendRequests(userId: string): Promise<Array<Friendship & {username: string}>> {
    const requests = await db
      .select({
        id: friendships.id,
        userId: friendships.userId,
        friendId: friendships.friendId,
        status: friendships.status,
        requestedBy: friendships.requestedBy,
        createdAt: friendships.createdAt,
        acceptedAt: friendships.acceptedAt,
        username: users.username,
        profileImage: users.profileImage
      })
      .from(friendships)
      .innerJoin(users, eq(users.id, friendships.friendId))
      .where(
        and(
          eq(friendships.userId, userId),
          eq(friendships.status, "pending"),
          ne(friendships.requestedBy, userId) // Only show requests they didn't send
        )
      )
      .orderBy(desc(friendships.createdAt));

    return requests as Array<Friendship & {username: string}>;
  }

  async acceptFriendRequest(requestId: string): Promise<Friendship> {
    // Update both sides of the friendship to accepted
    const [friendship] = await db
      .update(friendships)
      .set({
        status: "accepted",
        acceptedAt: new Date()
      })
      .where(eq(friendships.id, requestId))
      .returning();

    // Find and update the reverse friendship entry
    await db
      .update(friendships)
      .set({
        status: "accepted", 
        acceptedAt: new Date()
      })
      .where(
        and(
          eq(friendships.userId, friendship.friendId),
          eq(friendships.friendId, friendship.userId)
        )
      );

    return friendship;
  }

  async declineFriendRequest(requestId: string): Promise<boolean> {
    // Get the friendship details first
    const [friendship] = await db
      .select()
      .from(friendships)
      .where(eq(friendships.id, requestId));

    if (!friendship) return false;

    // Delete both sides of the friendship
    await db
      .delete(friendships)
      .where(eq(friendships.id, requestId));

    await db
      .delete(friendships)
      .where(
        and(
          eq(friendships.userId, friendship.friendId),
          eq(friendships.friendId, friendship.userId)
        )
      );

    return true;
  }

  async getFriendsFeed(userId: string): Promise<WorkoutSession[]> {
    try {
      // Get list of friend IDs for the current user
      const friendIds = await db
        .select({
          friendId: friendships.friendId
        })
        .from(friendships)
        .where(
          and(
            eq(friendships.userId, userId),
            eq(friendships.status, "accepted")
          )
        );

      // Create array of user IDs to include (friends + current user)
      const friendIdList = friendIds.map(f => f.friendId);
      const userIdsToInclude = [userId, ...friendIdList];

      // If no friends and no user ID, return empty array
      if (userIdsToInclude.length === 0) {
        return [];
      }

      // Get workout sessions from friends AND current user
      const sessions = await db
        .select()
        .from(workoutSessions)
        .where(
          and(
            eq(workoutSessions.isActive, false),
            // Show workouts from friends AND current user
            inArray(workoutSessions.userId, userIdsToInclude)
          )
        )
        .orderBy(desc(workoutSessions.startTime))
        .limit(10);

      // Get user info for each session
      const enrichedSessions = [];
      for (const session of sessions) {
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.id, session.userId))
          .limit(1);
        
        if (user) {
          enrichedSessions.push({
            ...session,
            username: user.username,
            profileImage: user.profileImage
          });
        }
      }

      return enrichedSessions;
    } catch (error) {
      console.error('getFriendsFeed error:', error);
      return [];
    }
  }

  async getFriends(userId: string): Promise<Array<{id: string, username: string, profileImage?: string, createdAt: string}>> {
    const friends = await db
      .select({
        id: users.id,
        username: users.username,
        profileImage: users.profileImage,
        createdAt: friendships.acceptedAt
      })
      .from(friendships)
      .innerJoin(users, eq(users.id, friendships.friendId))
      .where(
        and(
          eq(friendships.userId, userId),
          eq(friendships.status, "accepted")
        )
      )
      .orderBy(desc(friendships.acceptedAt));

    return friends.map(friend => ({
      id: friend.id,
      username: friend.username,
      profileImage: friend.profileImage || undefined,
      createdAt: friend.createdAt?.toISOString() || new Date().toISOString()
    }));
  }

  async removeFriend(userId: string, friendId: string): Promise<boolean> {
    try {
      // Delete both sides of the friendship
      await db
        .delete(friendships)
        .where(
          and(
            eq(friendships.userId, userId),
            eq(friendships.friendId, friendId)
          )
        );

      await db
        .delete(friendships)
        .where(
          and(
            eq(friendships.userId, friendId),
            eq(friendships.friendId, userId)
          )
        );

      return true;
    } catch (error) {
      console.error('Remove friend error:', error);
      return false;
    }
  }

  async areFriends(userId: string, friendId: string): Promise<boolean> {
    const friendship = await db
      .select()
      .from(friendships)
      .where(
        and(
          eq(friendships.userId, userId),
          eq(friendships.friendId, friendId),
          eq(friendships.status, "accepted")
        )
      )
      .limit(1);

    return friendship.length > 0;
  }

  async getUserStats(userId: string): Promise<{
    totalWorkouts: number;
    totalMinutes: number;
    weightVolume: number;
  }> {
    const sessions = await db
      .select()
      .from(workoutSessions)
      .where(
        and(
          eq(workoutSessions.userId, userId),
          eq(workoutSessions.isActive, false)
        )
      );

    const totalWorkouts = sessions.length;
    const totalMinutes = sessions.reduce((total, session) => {
      return total + (session.totalDuration || 0);
    }, 0);

    // Calculate weight volume (total weight lifted)
    const weightVolume = sessions.reduce((total, session) => {
      if (session.exercises && Array.isArray(session.exercises)) {
        return total + session.exercises.reduce((sessionTotal: number, exercise: any) => {
          if (exercise.sets && Array.isArray(exercise.sets)) {
            return sessionTotal + exercise.sets.reduce((exerciseTotal: number, set: any) => {
              const weight = set.weight || 0;
              const reps = set.reps || 0;
              return exerciseTotal + (weight * reps);
            }, 0);
          }
          return sessionTotal;
        }, 0);
      }
      return total;
    }, 0);

    return {
      totalWorkouts,
      totalMinutes: Math.round(totalMinutes / 60), // Convert to minutes
      weightVolume
    };
  }

  async deleteUserCascade(userId: string): Promise<boolean> {
    try {
      return await db.transaction(async (tx) => {
        // Step 1: Delete password reset tokens and password resets
        await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
        await tx.delete(passwordResets).where(eq(passwordResets.userId, userId));

        // Step 2: Delete follows (both following and followers)
        await tx.delete(follows).where(
          or(
            eq(follows.followerId, userId),
            eq(follows.followingId, userId)
          )
        );

        // Step 3: Delete friendships (both as user and friend, and as requester)
        await tx.delete(friendships).where(
          or(
            eq(friendships.userId, userId),
            eq(friendships.friendId, userId),
            eq(friendships.requestedBy, userId)
          )
        );

        // Step 4: Delete post likes by this user
        await tx.delete(postLikes).where(eq(postLikes.userId, userId));

        // Step 5: Delete post comments by this user
        await tx.delete(postComments).where(eq(postComments.userId, userId));

        // Step 6: Delete likes and comments on posts by this user, then delete the posts
        const userPosts = await tx.select({ id: posts.id }).from(posts).where(eq(posts.userId, userId));
        const userPostIds = userPosts.map(post => post.id);
        
        if (userPostIds.length > 0) {
          await tx.delete(postLikes).where(inArray(postLikes.postId, userPostIds));
          await tx.delete(postComments).where(inArray(postComments.postId, userPostIds));
          await tx.delete(posts).where(eq(posts.userId, userId));
        }

        // Step 7: Delete goal exercises for user's goals, then delete goals
        const userGoals = await tx.select({ id: goals.id }).from(goals).where(eq(goals.userId, userId));
        const userGoalIds = userGoals.map(goal => goal.id);
        
        if (userGoalIds.length > 0) {
          await tx.delete(goalExercises).where(inArray(goalExercises.goalId, userGoalIds));
          await tx.delete(goals).where(eq(goals.userId, userId));
        }

        // Step 8: Delete personal records and user stats
        await tx.delete(personalRecords).where(eq(personalRecords.userId, userId));
        await tx.delete(userStats).where(eq(userStats.userId, userId));

        // Step 9: Delete workout sessions and scheduled workouts
        await tx.delete(workoutSessions).where(eq(workoutSessions.userId, userId));
        await tx.delete(scheduledWorkouts).where(eq(scheduledWorkouts.userId, userId));

        // Step 10: Delete custom exercises created by this user
        await tx.delete(exercises).where(eq(exercises.userId, userId));

        // Step 11: Handle referral redemptions - delete records where user was referrer or redeemer
        await tx.delete(referralRedemptions).where(
          or(
            eq(referralRedemptions.referrerId, userId),
            eq(referralRedemptions.newUserId, userId)
          )
        );

        // For users who were referred by the deleting user, null out the referredByCode
        await tx.update(users)
          .set({ referredByCode: null })
          .where(eq(users.referredByCode, userId));

        // Step 12: Finally, delete the user
        const result = await tx.delete(users).where(eq(users.id, userId));

        // Return true if user was deleted successfully
        return result.rowCount !== null && result.rowCount > 0;
      });
    } catch (error) {
      console.error('Error deleting user cascade:', error);
      return false;
    }
  }

  // Weekly workout plans methods
  async getWeeklyPlan(userId: string): Promise<any | undefined> {
    const [plan] = await db.select()
      .from(weeklyWorkoutPlans)
      .where(and(
        eq(weeklyWorkoutPlans.userId, userId),
        eq(weeklyWorkoutPlans.isActive, true)
      ));
    return plan || undefined;
  }

  async createWeeklyPlan(userId: string, name: string = "My Weekly Plan"): Promise<any> {
    const [plan] = await db.insert(weeklyWorkoutPlans)
      .values({ userId, name, isActive: true })
      .returning();
    return plan;
  }

  async updateWeeklyPlan(planId: string, updates: any): Promise<any | undefined> {
    const [plan] = await db.update(weeklyWorkoutPlans)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(weeklyWorkoutPlans.id, planId))
      .returning();
    return plan || undefined;
  }

  async deleteWeeklyPlan(planId: string): Promise<boolean> {
    const result = await db.delete(weeklyWorkoutPlans)
      .where(eq(weeklyWorkoutPlans.id, planId));
    return result.rowCount !== null && result.rowCount > 0;
  }

  // Weekly plan days methods - now scoped by weekStartDate for independent weeks
  async getWeeklyPlanDays(weeklyPlanId: string, weekStartDate?: string): Promise<any[]> {
    if (weekStartDate) {
      return await db.select()
        .from(weeklyPlanDays)
        .where(and(
          eq(weeklyPlanDays.weeklyPlanId, weeklyPlanId),
          eq(weeklyPlanDays.weekStartDate, weekStartDate)
        ));
    }
    // Legacy: return all days if no weekStartDate provided (shouldn't happen anymore)
    return await db.select()
      .from(weeklyPlanDays)
      .where(eq(weeklyPlanDays.weeklyPlanId, weeklyPlanId));
  }

  async getWeeklyPlanDay(weeklyPlanId: string, dayOfWeek: number, weekStartDate?: string): Promise<any | undefined> {
    if (weekStartDate) {
      const [day] = await db.select()
        .from(weeklyPlanDays)
        .where(and(
          eq(weeklyPlanDays.weeklyPlanId, weeklyPlanId),
          eq(weeklyPlanDays.dayOfWeek, dayOfWeek),
          eq(weeklyPlanDays.weekStartDate, weekStartDate)
        ));
      return day || undefined;
    }
    // Legacy: return day without weekStartDate filter
    const [day] = await db.select()
      .from(weeklyPlanDays)
      .where(and(
        eq(weeklyPlanDays.weeklyPlanId, weeklyPlanId),
        eq(weeklyPlanDays.dayOfWeek, dayOfWeek)
      ));
    return day || undefined;
  }

  async createOrUpdateWeeklyPlanDay(dayData: any): Promise<any> {
    const { weeklyPlanId, dayOfWeek, weekStartDate, title, isRestDay, exercises } = dayData;
    
    // Check if day already exists for this specific week
    const existingDay = await this.getWeeklyPlanDay(weeklyPlanId, dayOfWeek, weekStartDate);
    
    if (existingDay) {
      const [updated] = await db.update(weeklyPlanDays)
        .set({ title, isRestDay, exercises })
        .where(eq(weeklyPlanDays.id, existingDay.id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(weeklyPlanDays)
        .values({ weeklyPlanId, dayOfWeek, weekStartDate: weekStartDate || "", title, isRestDay, exercises: exercises || [] })
        .returning();
      return created;
    }
  }

  async deleteWeeklyPlanDay(dayId: string): Promise<boolean> {
    const result = await db.delete(weeklyPlanDays)
      .where(eq(weeklyPlanDays.id, dayId));
    return result.rowCount !== null && result.rowCount > 0;
  }

  // Weekly plan completions methods
  async getWeeklyPlanCompletions(userId: string, weekStartDate: string): Promise<any[]> {
    return await db.select()
      .from(weeklyPlanCompletions)
      .where(and(
        eq(weeklyPlanCompletions.userId, userId),
        eq(weeklyPlanCompletions.weekStartDate, weekStartDate)
      ));
  }

  async markDayComplete(weeklyPlanId: string, userId: string, weekStartDate: string, dayOfWeek: number, sessionId?: string): Promise<any> {
    // Check if already marked
    const [existing] = await db.select()
      .from(weeklyPlanCompletions)
      .where(and(
        eq(weeklyPlanCompletions.weeklyPlanId, weeklyPlanId),
        eq(weeklyPlanCompletions.userId, userId),
        eq(weeklyPlanCompletions.weekStartDate, weekStartDate),
        eq(weeklyPlanCompletions.dayOfWeek, dayOfWeek)
      ));
    
    if (existing) {
      // Update existing
      const [updated] = await db.update(weeklyPlanCompletions)
        .set({ sessionId, completedAt: new Date() })
        .where(eq(weeklyPlanCompletions.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new
      const [created] = await db.insert(weeklyPlanCompletions)
        .values({ weeklyPlanId, userId, weekStartDate, dayOfWeek, sessionId, completedAt: new Date() })
        .returning();
      return created;
    }
  }

  async unmarkDayComplete(weeklyPlanId: string, userId: string, weekStartDate: string, dayOfWeek: number): Promise<boolean> {
    const result = await db.delete(weeklyPlanCompletions)
      .where(and(
        eq(weeklyPlanCompletions.weeklyPlanId, weeklyPlanId),
        eq(weeklyPlanCompletions.userId, userId),
        eq(weeklyPlanCompletions.weekStartDate, weekStartDate),
        eq(weeklyPlanCompletions.dayOfWeek, dayOfWeek)
      ));
    return result.rowCount !== null && result.rowCount > 0;
  }
}

export const storage = new DatabaseStorage();

// Add sample GPS cardio workout for demo
async function addSampleGpsWorkout() {
  try {
    // Check if sample already exists
    const existingSessions = await storage.getWorkoutSessions("test-user-123");
    const hasGpsSample = existingSessions.some(session => 
      session.name === "Morning Run - GPS Tracked" && session.hasGpsTracking
    );
    
    if (!hasGpsSample) {
      console.log("Adding sample GPS cardio workout...");
      
      // Sample GPS route (a small loop in Tennessee)
      const sampleGpsPoints = [
        { latitude: 35.933800, longitude: -83.936136, timestamp: Date.now() - 20*60*1000, accuracy: 15, speed: 0 },
        { latitude: 35.934200, longitude: -83.936500, timestamp: Date.now() - 19*60*1000, accuracy: 12, speed: 5.5 },
        { latitude: 35.934600, longitude: -83.936800, timestamp: Date.now() - 18*60*1000, accuracy: 10, speed: 6.2 },
        { latitude: 35.935000, longitude: -83.937100, timestamp: Date.now() - 17*60*1000, accuracy: 8, speed: 6.8 },
        { latitude: 35.935200, longitude: -83.937400, timestamp: Date.now() - 16*60*1000, accuracy: 11, speed: 7.1 },
        { latitude: 35.935100, longitude: -83.937800, timestamp: Date.now() - 15*60*1000, accuracy: 9, speed: 6.9 },
        { latitude: 35.934800, longitude: -83.938000, timestamp: Date.now() - 14*60*1000, accuracy: 13, speed: 6.5 },
        { latitude: 35.934400, longitude: -83.938200, timestamp: Date.now() - 13*60*1000, accuracy: 10, speed: 7.2 },
        { latitude: 35.934000, longitude: -83.937900, timestamp: Date.now() - 12*60*1000, accuracy: 12, speed: 6.8 },
        { latitude: 35.933700, longitude: -83.937500, timestamp: Date.now() - 11*60*1000, accuracy: 14, speed: 6.4 },
        { latitude: 35.933500, longitude: -83.937100, timestamp: Date.now() - 10*60*1000, accuracy: 8, speed: 7.0 },
        { latitude: 35.933400, longitude: -83.936700, timestamp: Date.now() - 9*60*1000, accuracy: 11, speed: 6.7 },
        { latitude: 35.933600, longitude: -83.936400, timestamp: Date.now() - 8*60*1000, accuracy: 9, speed: 6.9 },
        { latitude: 35.933800, longitude: -83.936136, timestamp: Date.now() - 7*60*1000, accuracy: 15, speed: 5.8 }
      ];

      // Calculate total distance in meters (approximately 0.5 miles)
      const totalDistanceMeters = 804.67; // ~0.5 miles
      const maxSpeedMps = Math.max(...sampleGpsPoints.map(p => p.speed || 0)) * 0.44704; // Convert mph to m/s
      const avgSpeedMps = (totalDistanceMeters / (13 * 60)); // 13 minutes in seconds

      await storage.createWorkoutSession({
        userId: "test-user-123",
        name: "Morning Run - GPS Tracked",
        startTime: new Date(Date.now() - 20*60*1000), // 20 minutes ago
        endTime: new Date(Date.now() - 7*60*1000),   // 7 minutes ago (13 min duration)
        totalDuration: 13 * 60, // 13 minutes in seconds
        exercises: [{
          exerciseId: "running-outdoor",
          name: "Outdoor Running",
          type: "cardio",
          sets: [{
            setNumber: 1,
            reps: 1,
            duration: 13 * 60,
            completed: true
          }]
        }],
        isActive: false,
        hasGpsTracking: true,
        gpsData: {
          points: sampleGpsPoints,
          distance: totalDistanceMeters,
          maxSpeed: maxSpeedMps,
          averageSpeed: avgSpeedMps
        }
      });
      
      console.log("Sample GPS cardio workout added successfully");
    }
  } catch (error) {
    console.log("Note: Could not add sample GPS workout (DB might not be ready):", String(error));
  }
}

// Initialize sample data
addSampleGpsWorkout();

// Add premium developer user
async function addPremiumDeveloperUser() {
  try {
    const existingUser = await storage.getUserByUsername("developer");
    if (!existingUser) {
      console.log("Creating premium developer user...");
      
      const trialEnd = new Date();
      trialEnd.setFullYear(trialEnd.getFullYear() + 10); // 10 years from now
      
      // Hash the password
      const hashedPassword = await bcrypt.hash("dev123", 10);
      
      await storage.createUser({
        username: "developer",
        password: hashedPassword, // Hashed password for proper authentication
        subscriptionStatus: "active",
        planType: "standard_ai", // Premium plan with AI features
        trialEndsAt: trialEnd,
        // Add some sample biometrics
        sex: "M",
        height: 180, // 5'11"
        weight: 175,
        age: 28,
        interests: ["Running", "Extreme Lifting", "Athletes"],
        postPrivacy: "global"
      });
      
      console.log("Premium developer user created successfully");
      console.log("Username: developer");
      console.log("Password: dev123");
      console.log("Plan: Standard + AI (Premium)");
      console.log("Status: Active (10-year trial)");
    }
  } catch (error) {
    console.log("Note: Could not create developer user (DB might not be ready):", String(error));
  }
}

// Initialize premium user
addPremiumDeveloperUser();

// Add additional test accounts
async function addTestAccounts() {
  try {
    const testAccounts = [
      { username: "chris", password: "chrism123" },
      { username: "kaden", password: "kadenr123" },
      { username: "peter", password: "peterw123" }
    ];

    for (const account of testAccounts) {
      const existingUser = await storage.getUserByUsername(account.username);
      if (!existingUser) {
        console.log(`Creating test account: ${account.username}...`);
        
        const trialEnd = new Date();
        trialEnd.setFullYear(trialEnd.getFullYear() + 10); // 10 years from now
        
        // Hash the password
        const hashedPassword = await bcrypt.hash(account.password, 10);
        
        await storage.createUser({
          username: account.username,
          password: hashedPassword, // Hashed password for proper authentication
          subscriptionStatus: "active",
          planType: "standard_ai", // Premium plan with AI features
          trialEndsAt: trialEnd,
          // Add sample biometrics
          sex: account.username === "chris" ? "M" : account.username === "kaden" ? "M" : "M",
          height: account.username === "chris" ? 175 : account.username === "kaden" ? 185 : 170,
          weight: account.username === "chris" ? 165 : account.username === "kaden" ? 190 : 160,
          age: account.username === "chris" ? 25 : account.username === "kaden" ? 22 : 30,
          interests: ["Running", "Extreme Lifting", "Athletes"],
          postPrivacy: "global"
        });
        
        console.log(`✅ Test account created: ${account.username} (Premium AI plan, 10-year trial)`);
      }
    }
  } catch (error) {
    console.log("Note: Could not create test accounts (DB might not be ready):", String(error));
  }
}

// Initialize test accounts
addTestAccounts();
