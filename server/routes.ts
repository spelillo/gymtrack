import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { posts } from "@shared/schema";
import { 
  insertUserSchema, 
  insertWorkoutSessionSchema, 
  insertExerciseSchema, 
  insertGoalSchema,
  insertPostSchema,
  insertFollowSchema,
  insertPostLikeSchema,
  insertPostCommentSchema,
  insertScheduledWorkoutSchema,
  AVAILABLE_INTERESTS
} from "@shared/schema";
import { z } from "zod";
import { generateWorkout, type WorkoutRequest } from "./ai-service";
import { generateWorkoutLocally } from "./local-ai-service";
import { generateChatWorkout } from "./ai-chat-service";
import { aiWorkoutEngine, type WorkoutPreferences } from "./ai-workout-engine";
import { sendForgotUsernameEmail, sendPasswordResetEmail, sendEmail, sendWelcomeEmail, sendAccountDeletionEmail } from "./email-service";
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import {
  ObjectStorageService,
  ObjectNotFoundError,
  InvalidUploadTokenError,
} from "./objectStorage";
import { generateProgressReportPDF, calculateExerciseStats, generateAIInterpretation } from "./pdf-generator";

// Encryption functions for password recovery
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex');
const ALGORITHM = 'aes-256-cbc';

function encryptPassword(password: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex').subarray(0, 32), iv);
  let encrypted = cipher.update(password, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decryptPassword(encryptedPassword: string): string {
  try {
    const parts = encryptedPassword.split(':');
    if (parts.length !== 2) {
      // If it's not in encrypted format, return as is (for legacy passwords)
      return encryptedPassword;
    }
    const iv = Buffer.from(parts[0], 'hex');
    const encrypted = parts[1];
    const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex').subarray(0, 32), iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    // If decryption fails, return a placeholder
    console.error('Password decryption failed:', error);
    return 'Unable to decrypt password';
  }
}

export async function registerRoutes(app: Express): Promise<Server> {

  // Health check endpoint for deployment diagnostics
  app.get("/api/health", async (req, res) => {
    try {
      // Check database connection
      await db.execute({ sql: "SELECT 1" });
      
      res.json({
        status: "healthy",
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        database: "connected",
        secrets: {
          sessionSecret: !!process.env.SESSION_SECRET,
          databaseUrl: !!process.env.DATABASE_URL,
          pgDatabase: !!process.env.PGDATABASE,
          pgHost: !!process.env.PGHOST,
        }
      });
    } catch (error) {
      res.status(503).json({
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Authentication routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      const { referralCode } = req.body;
      
      // Check if user already exists
      const existingUser = await storage.getUserByUsername(userData.username);
      if (existingUser) {
        return res.status(400).json({ message: "Username already exists" });
      }
      
      // Check if email is already registered if provided
      if (userData.email) {
        const existingEmail = await storage.getUserByEmail(userData.email);
        if (existingEmail) {
          return res.status(400).json({ message: "Email already registered" });
        }
      }
      
      // Hash the password for auth and encrypt original for recovery
      const hashedPassword = await bcrypt.hash(userData.password, 10);
      const encryptedOriginalPassword = encryptPassword(userData.password);
      
      let referredByCode = null;
      
      if (referralCode) {
        const referrer = await storage.getUserByReferralCode(referralCode);
        if (referrer) {
          referredByCode = referralCode;
        } else {
          console.log(`Invalid referral code: ${referralCode}`);
        }
      }
      
      // Generate unique referral code for new user
      const newUserReferralCode = crypto.randomBytes(8).toString('hex').toUpperCase();
      
      // Send welcome email immediately when user clicks Create Account
      if (userData.email) {
        try {
          await sendWelcomeEmail(userData.email, userData.username);
          console.log(`Welcome email sent immediately to: ${userData.username} (${userData.email})`);
        } catch (error) {
          // Log error but don't fail registration if email fails
          console.error(`Failed to send welcome email to ${userData.email}:`, error);
        }
      }

      // Generate unique recovery ID for new user
      const newUserRecoveryId = crypto.randomBytes(16).toString('hex').toUpperCase();
      
      // Free mode: grant access immediately while billing is disabled.
      const user = await storage.createUser({
        username: userData.username,
        password: hashedPassword,
        email: userData.email,
        dateOfBirth: userData.dateOfBirth,
        subscriptionStatus: 'active',
        planType: 'standard_ai',
        trialEndsAt: null,
        referralCode: newUserReferralCode,
        referredByCode,
        recoveryId: newUserRecoveryId,
        profileImage: encryptedOriginalPassword // Store encrypted password in profileImage field temporarily
      });

      res.status(201).json({
        message: "Registration successful",
        user: { id: user.id, username: user.username },
        trialEndsAt: user.trialEndsAt,
        requiresSubscription: false
      });
    } catch (error) {
      console.error("Registration error:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", details: error.errors });
      }
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ message: "Username and password are required" });
      }

      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Compare password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Store encrypted password for recovery if not already stored
      if (!user.profileImage) {
        const encryptedPassword = encryptPassword(password);
        await storage.updateUser(user.id, { profileImage: encryptedPassword });
        console.log(`Stored encrypted password for user: ${user.username}`);
      }


      // Store user in session for 24-hour persistence
      (req.session as any).userId = user.id;
      (req.session as any).loginTime = Date.now();

      // Return user info including subscription status
      res.json({
        id: user.id,
        username: user.username,
        email: user.email,
        subscriptionStatus: user.subscriptionStatus,
        planType: user.planType || 'standard',
        trialEndsAt: user.trialEndsAt,
        referralCode: user.referralCode
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Session check endpoint - silently returns current user if session is valid
  app.get("/api/auth/session", async (req, res) => {
    try {
      const userId = (req.session as any)?.userId;
      
      if (!userId) {
        return res.status(401).json({ authenticated: false });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        // Clear invalid session
        req.session.destroy(() => {});
        return res.status(401).json({ authenticated: false });
      }

      // Return user data
      res.json({
        authenticated: true,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          subscriptionStatus: user.subscriptionStatus,
          planType: user.planType || 'standard',
          trialEndsAt: user.trialEndsAt,
          referralCode: user.referralCode
        }
      });
    } catch (error) {
      console.error("Session check error:", error);
      res.status(500).json({ authenticated: false });
    }
  });

  // Logout endpoint - clears server session
  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ message: "Logout failed" });
      }
      res.clearCookie('connect.sid');
      res.json({ message: "Logged out successfully" });
    });
  });

  // Goals endpoints
  app.get("/api/goals/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const goals = await storage.getUserGoals(userId);
      res.json(goals);
    } catch (error) {
      console.error('Failed to fetch goals:', error);
      res.status(500).json({ error: 'Failed to fetch goals' });
    }
  });

  app.post("/api/goals", async (req, res) => {
    try {
      // Handle date conversion before validation
      const bodyData = { ...req.body };
      if (bodyData.deadline && typeof bodyData.deadline === 'string' && bodyData.deadline.trim() !== '') {
        bodyData.deadline = new Date(bodyData.deadline);
      } else if (bodyData.deadline === '' || bodyData.deadline === null) {
        bodyData.deadline = null;
      }
      
      const goalData = insertGoalSchema.parse(bodyData);
      const goal = await storage.createGoal(goalData);
      res.json(goal);
    } catch (error) {
      console.error('Failed to create goal:', error);
      res.status(500).json({ error: 'Failed to create goal' });
    }
  });

  app.patch("/api/goals/:goalId", async (req, res) => {
    try {
      const { goalId } = req.params;
      const updates = req.body;
      const goal = await storage.updateGoal(goalId, updates);
      res.json(goal);
    } catch (error) {
      console.error('Failed to update goal:', error);
      res.status(500).json({ error: 'Failed to update goal' });
    }
  });

  app.delete("/api/goals/:goalId", async (req, res) => {
    try {
      const { goalId } = req.params;
      await storage.deleteGoal(goalId);
      res.json({ success: true });
    } catch (error) {
      console.error('Failed to delete goal:', error);
      res.status(500).json({ error: 'Failed to delete goal' });
    }
  });

  app.get("/api/goals/:goalId/exercises", async (req, res) => {
    try {
      const { goalId } = req.params;
      const exercises = await storage.getGoalExercises(goalId);
      res.json(exercises || []);
    } catch (error) {
      console.error('Failed to fetch goal exercises:', error);
      res.json([]);
    }
  });

  // Exercises API routes
  app.get("/api/exercises", async (req, res) => {
    try {
      const exercises = await storage.getExercises();
      res.json(exercises || []);
    } catch (error) {
      console.error('Failed to fetch exercises:', error);
      res.json([]);
    }
  });

  // Create custom exercise
  app.post("/api/exercises", async (req, res) => {
    try {
      const exerciseData = req.body;
      
      // Validate required fields
      if (!exerciseData.name || !exerciseData.category || !exerciseData.muscleGroups || exerciseData.muscleGroups.length === 0) {
        return res.status(400).json({ 
          message: "Missing required fields: name, category, and muscleGroups are required" 
        });
      }

      const insertExercise = {
        name: exerciseData.name,
        category: exerciseData.category,
        muscleGroups: exerciseData.muscleGroups,
        instructions: exerciseData.instructions || null,
        equipment: exerciseData.equipment || null,
        userId: exerciseData.userId || null
      };

      const newExercise = await storage.createExercise(insertExercise);
      res.status(201).json(newExercise);
    } catch (error) {
      console.error('Failed to create exercise:', error);
      res.status(500).json({ message: "Failed to create exercise" });
    }
  });

  // Get user's custom exercises
  app.get("/api/exercises/user/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const userExercises = await storage.getUserCustomExercises(userId);
      res.json(userExercises || []);
    } catch (error) {
      console.error('Failed to fetch user exercises:', error);
      res.json([]);
    }
  });

  // AI Workout Generation Routes
  app.post("/api/workout-plans/generate", async (req, res) => {
    try {
      const { userInput } = req.body;
      
      if (!userInput || typeof userInput !== 'string') {
        return res.status(400).json({ error: "User input is required" });
      }
      
      // Get available exercises from database
      const exercises = await storage.getExercises();
      
      // Use local keyword-based generation as fallback
      console.log("Generating workout using keyword-based approach for:", userInput);
      const workoutPlan = generateWorkoutLocally({ userInput, availableExercises: exercises });
      
      res.json(workoutPlan);
    } catch (error) {
      console.error("Workout generation error:", error);
      res.status(500).json({ error: "Failed to generate workout plan" });
    }
  });

  // Create the missing endpoint that the frontend expects
  app.post("/api/ai/generate-workout", async (req, res) => {
    try {
      const { userInput } = req.body;
      
      if (!userInput || typeof userInput !== 'string') {
        return res.status(400).json({ error: "User input is required" });
      }
      
      // Get available exercises from database
      const exercises = await storage.getExercises();
      
      // Use enhanced AI chat service for better keyword detection
      const result = await generateChatWorkout({ userInput });
      
      res.json(result.workoutPlan);
    } catch (error) {
      console.error("AI workout generation error:", error);
      res.status(500).json({ error: "Failed to generate workout plan" });
    }
  });

  app.post("/api/ai/chat-workout", async (req, res) => {
    try {
      const { userInput, userId } = req.body;
      
      if (!userInput || typeof userInput !== 'string') {
        return res.status(400).json({ error: "User input is required" });
      }
      
      // Get available exercises from database
      const exercises = await storage.getExercises();
      
      // Use enhanced AI chat service for better keyword detection
      const result = await generateChatWorkout({ userInput });
      
      res.json(result);
    } catch (error) {
      console.error("Chat workout error:", error);
      
      // Simple fallback response
      const fallbackResponse = {
        response: "I'm here to help you create amazing workouts! Try describing what type of exercise you'd like to do - like 'upper body strength', 'cardio workout', or 'quick 20 minute routine'.",
        workoutPlan: null
      };
      
      res.json(fallbackResponse);
    }
  });

  app.post("/api/goals/:goalId/generate-workout", async (req, res) => {
    try {
      const { goalId } = req.params;
      const goal = await storage.getGoal(goalId);
      
      if (!goal) {
        return res.status(404).json({ error: "Goal not found" });
      }
      
      // Get available exercises
      const exercises = await storage.getExercises();
      
      // Create workout based on goal type
      let userInput = "";
      if (goal.type === "strength") {
        userInput = `strength training workout for ${goal.title}`;
      } else if (goal.type === "endurance") {
        userInput = `cardio endurance workout for ${goal.title}`;
      } else if (goal.type === "weight_loss") {
        userInput = `fat burning workout for ${goal.title}`;
      } else if (goal.type === "flexibility") {
        userInput = `flexibility and mobility workout for ${goal.title}`;
      } else {
        userInput = `general fitness workout for ${goal.title}`;
      }
      
      const workoutPlan = generateWorkoutLocally({ userInput, availableExercises: exercises });
      res.json(workoutPlan);
    } catch (error) {
      console.error("Goal workout generation error:", error);
      res.status(500).json({ error: "Failed to generate goal-specific workout" });
    }
  });

  // Helper function to check and update personal records
  async function checkAndUpdatePersonalRecords(userId: string, exercises: any[], workoutSessionId?: string) {
    console.log("Checking personal records for user:", userId, "session:", workoutSessionId);
    
    for (const exercise of exercises) {
      const exerciseName = exercise.name;
      const completedSets = exercise.sets.filter((set: any) => set.completed && set.weight > 0);
      
      if (completedSets.length === 0) continue;
      
      // Find the maximum weight lifted for this exercise in this session
      const maxWeight = Math.max(...completedSets.map((set: any) => set.weight));
      
      // Get current personal record for this exercise
      const currentRecord = await storage.getPersonalRecord(userId, exerciseName);
      
      // If no record exists or new weight is higher, create/update record
      if (!currentRecord || maxWeight > currentRecord.weight) {
        await storage.createOrUpdatePersonalRecord({
          userId,
          exerciseName,
          weight: maxWeight,
          reps: completedSets.find((set: any) => set.weight === maxWeight)?.reps || 1,
          achievedAt: new Date(),
          workoutSessionId: workoutSessionId
        });
        
        console.log(`New personal record for ${exerciseName}: ${maxWeight}lbs`);
      }
    }
  }

  // Workout Plan Routes
  app.get("/api/workout-plans", async (req, res) => {
    try {
      const category = req.query.category as string;
      const plans = category
        ? await storage.getWorkoutPlansByCategory(category)
        : await storage.getWorkoutPlans();
      res.json(plans);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch workout plans" });
    }
  });

  app.get("/api/workout-plans/:id", async (req, res) => {
    try {
      const plan = await storage.getWorkoutPlan(req.params.id);
      if (!plan) {
        return res.status(404).json({ message: "Workout plan not found" });
      }
      res.json(plan);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch workout plan" });
    }
  });

  // Workout Session Routes
  app.get("/api/workout-sessions", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ message: "User ID required" });
      }
      
      // Get sessions for current user ONLY - no backwards compatibility
      const sessions = await storage.getWorkoutSessions(userId);
      
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch workout sessions" });
    }
  });

  app.get("/api/workout-sessions/active/:userId", async (req, res) => {
    try {
      const userId = req.params.userId;
      if (!userId) {
        return res.status(400).json({ message: "User ID required" });
      }
      
      const activeSession = await storage.getActiveWorkoutSession(userId);
      res.json(activeSession || null);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch active workout session" });
    }
  });

  app.post("/api/workout-sessions", async (req, res) => {
    try {
      console.log("Received session data:", JSON.stringify(req.body, null, 2));
      
      // Convert string dates to Date objects
      const requestData = {
        ...req.body,
        startTime: new Date(req.body.startTime),
        endTime: req.body.endTime ? new Date(req.body.endTime) : undefined,
        // Handle repeat workouts by setting planId to null if it starts with "repeat-"
        planId: req.body.planId && req.body.planId.startsWith("repeat-") ? null : req.body.planId,
      };
      
      const sessionData = insertWorkoutSessionSchema.parse(requestData);
      
      // Get user info to populate username
      const user = await storage.getUser(sessionData.userId);
      if (!user) {
        return res.status(400).json({ message: "User not found" });
      }
      
      // Prepare full session data with calculated fields
      const fullSessionData = {
        ...sessionData,
        username: user.username,
        startTimeEt: new Date(sessionData.startTime.toLocaleString("en-US", { timeZone: "America/New_York" })),
        endTimeEt: sessionData.endTime ? new Date(sessionData.endTime.toLocaleString("en-US", { timeZone: "America/New_York" })) : undefined,
        durationMins: sessionData.totalDuration ? Math.round((sessionData.totalDuration / 60) * 100) / 100 : undefined,
      };
      
      const session = await storage.createWorkoutSession(fullSessionData);
      res.json(session);
    } catch (error) {
      console.error("Session validation error:", error);
      res.status(400).json({ message: "Invalid session data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.patch("/api/workout-sessions/:id", async (req, res) => {
    try {
      const updates = { ...req.body };
      console.log("Updating workout session:", req.params.id, "with updates:", JSON.stringify(updates, null, 2));
      
      // Convert string dates to Date objects and calculate ET times
      if (updates.endTime && typeof updates.endTime === 'string') {
        updates.endTime = new Date(updates.endTime);
        updates.endTimeEt = new Date(updates.endTime.toLocaleString("en-US", { timeZone: "America/New_York" }));
      }
      if (updates.startTime && typeof updates.startTime === 'string') {
        updates.startTime = new Date(updates.startTime);
        updates.startTimeEt = new Date(updates.startTime.toLocaleString("en-US", { timeZone: "America/New_York" }));
      }
      
      const session = await storage.updateWorkoutSession(req.params.id, updates);
      if (!session) {
        return res.status(404).json({ message: "Workout session not found" });
      }
      
      // Check for new personal records when workout is completed
      if (updates.endTime && updates.exercises) {
        try {
          await checkAndUpdatePersonalRecords(session.userId, updates.exercises, req.params.id);
        } catch (prError) {
          console.error("Failed to update personal records:", prError);
          // Don't fail the whole request if PR update fails
        }
      }
      
      res.json(session);
    } catch (error) {
      console.error("Failed to update workout session:", error);
      res.status(500).json({ message: "Failed to update workout session", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete("/api/workout-sessions/:id", async (req, res) => {
    try {
      const success = await storage.deleteWorkoutSession(req.params.id);
      if (!success) {
        return res.status(404).json({ message: "Workout session not found" });
      }
      res.json({ message: "Workout session deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete workout session" });
    }
  });

  // User biometrics routes
  app.get("/api/users/:userId", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      // Return user data without password
      const { password, ...userData } = user;
      res.json(userData);
    } catch (error) {
      console.error("Failed to fetch user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.patch("/api/users/:userId/biometrics", async (req, res) => {
    try {
      console.log("Updating biometrics for user:", req.params.userId);
      console.log("Biometrics data:", req.body);
      
      const { sex, height, weight, age } = req.body;
      const biometricsUpdate = { sex, height, weight, age };
      
      const updatedUser = await storage.updateUser(req.params.userId, biometricsUpdate);
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      console.log("Successfully updated user biometrics");
      const { password, ...userData } = updatedUser;
      res.json(userData);
    } catch (error) {
      console.error("Failed to update biometrics:", error);
      res.status(500).json({ message: "Failed to update biometrics", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Personal Records Routes
  app.get("/api/personal-records/:userId", async (req, res) => {
    try {
      const userId = req.params.userId;
      if (!userId) {
        return res.status(400).json({ message: "User ID required" });
      }
      
      // Get records for current user ONLY - no backwards compatibility
      const records = await storage.getUserPersonalRecords(userId);
      
      res.json(records);
    } catch (error) {
      console.error("Failed to fetch personal records:", error);
      res.status(500).json({ message: "Failed to fetch personal records" });
    }
  });

  // Get PR for specific exercise
  app.get("/api/personal-records/:userId/:exerciseName", async (req, res) => {
    try {
      const { userId, exerciseName } = req.params;
      if (!userId || !exerciseName) {
        return res.status(400).json({ message: "User ID and exercise name required" });
      }

      const record = await storage.getPersonalRecord(userId, decodeURIComponent(exerciseName));
      res.json(record || null);
    } catch (error) {
      console.error("Failed to fetch personal record:", error);
      res.status(500).json({ message: "Failed to fetch personal record" });
    }
  });

  // Create or update personal record
  app.post("/api/workout-sessions/personal-record", async (req, res) => {
    try {
      const { userId, exerciseName, weight, reps, achievedAt, workoutSessionId } = req.body;
      
      console.log('PR Request received:', { userId, exerciseName, weight, reps, workoutSessionId });
      
      if (!userId || !exerciseName || !weight || !reps) {
        return res.status(400).json({ message: "Missing required fields" });
      }

      // Skip PR creation if workoutSessionId is "new" (invalid session)
      if (workoutSessionId === "new") {
        console.log('Skipping PR creation - invalid session ID "new"');
        return res.status(400).json({ message: 'Invalid workout session ID' });
      }

      const record = await storage.createOrUpdatePersonalRecord({
        userId,
        exerciseName,
        weight,
        reps,
        achievedAt: achievedAt ? new Date(achievedAt) : new Date(),
        workoutSessionId,
      });

      res.json(record);
    } catch (error) {
      console.error("Failed to create/update personal record:", error);
      res.status(500).json({ message: "Failed to create/update personal record" });
    }
  });

  // Generate Workout Progress Report PDF
  app.get("/api/workout-progress-report/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      
      if (!userId) {
        return res.status(400).json({ message: "User ID is required" });
      }

      // Fetch user data
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Fetch workout sessions
      const sessions = await storage.getWorkoutSessions(userId);
      
      // Fetch personal records
      const personalRecords = await storage.getUserPersonalRecords(userId);

      // Calculate exercise statistics
      const exerciseStats = calculateExerciseStats(sessions, personalRecords);

      // Calculate total weight lifted (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const recentSessions = sessions.filter((s: any) => 
        new Date(s.startTime) >= thirtyDaysAgo && 
        !s.isActive &&
        s.endTime
      );

      let totalWeightLifted = 0;
      recentSessions.forEach((session: any) => {
        session.exercises?.forEach((exercise: any) => {
          if (!exercise.sets || !Array.isArray(exercise.sets)) return;
          
          exercise.sets.forEach((set: any) => {
            if (set.completed && set.weight && set.reps) {
              totalWeightLifted += set.weight * set.reps;
            }
          });
        });
      });

      // Generate AI interpretation
      const aiInterpretation = generateAIInterpretation(exerciseStats, totalWeightLifted);

      // Generate PDF
      const pdfBuffer = await generateProgressReportPDF({
        user,
        sessions: recentSessions,
        personalRecords,
        totalWeightLifted,
        exerciseStats,
        aiInterpretation
      });

      // Set headers for PDF download
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=Workout_Progress_Report_${Date.now()}.pdf`);
      res.setHeader('Content-Length', pdfBuffer.length);

      res.send(pdfBuffer);
    } catch (error) {
      console.error("Failed to generate progress report:", error);
      res.status(500).json({ message: "Failed to generate progress report" });
    }
  });

  // Feedback submission route
  app.post("/api/feedback", async (req, res) => {
    try {
      const { userId, feedback } = req.body;
      
      if (!feedback || !feedback.trim()) {
        return res.status(400).json({ message: "Feedback text is required" });
      }
      
      // Get user info for logging
      let userInfo = "Anonymous User";
      if (userId) {
        try {
          const user = await storage.getUser(userId);
          if (user) {
            userInfo = `${user.username} (${user.email || 'no email'})`;
          }
        } catch (error) {
          console.log("Could not fetch user info for feedback");
        }
      }
      
      // Log the feedback to console for now (fallback when email fails)
      console.log("=== NEW FEEDBACK RECEIVED ===");
      console.log(`From: ${userInfo}`);
      console.log(`User ID: ${userId || 'Not provided'}`);
      console.log(`Submitted: ${new Date().toLocaleString()}`);
      console.log(`Feedback: ${feedback}`);
      console.log("=============================");
      
      // Try to send email, but don't fail if it doesn't work
      try {
        const emailSent = await sendEmail({
          to: "lifebud001@gmail.com",
          subject: `LifeBud Feedback from ${userInfo}`,
          html: `
            <h2>New Feedback Received</h2>
            <p><strong>From:</strong> ${userInfo}</p>
            <p><strong>User ID:</strong> ${userId || 'Not provided'}</p>
            <p><strong>Submitted:</strong> ${new Date().toLocaleString()}</p>
            <br>
            <h3>Feedback:</h3>
            <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; white-space: pre-wrap;">${feedback}</div>
          `
        });
        
        if (emailSent) {
          console.log("Feedback email sent successfully");
        } else {
          console.log("Feedback email failed to send, but feedback logged to console");
        }
      } catch (emailError) {
        console.log("Email service error:", emailError);
        console.log("Feedback logged to console instead");
      }
      
      // Always return success since we log to console as fallback
      res.json({ 
        message: "Thank you for your feedback! We've received it and will review it soon."
      });
    } catch (error) {
      console.error("Failed to submit feedback:", error);
      res.status(500).json({ 
        message: "Failed to submit feedback. Please try again later."
      });
    }
  });

  // Password recovery route (email only)
  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      // Find user by email
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ message: "No account found with that email" });
      }
      
      // Use existing recovery ID (all users now have one from account creation)
      let recoveryId = user.recoveryId;
      if (!recoveryId) {
        // Fallback: generate one if somehow missing (for legacy accounts)
        const newRecoveryId = crypto.randomBytes(16).toString('hex').toUpperCase();
        await storage.updateUser(user.id, { recoveryId: newRecoveryId });
        recoveryId = newRecoveryId;
      }
      
      // Send recovery ID to user's email
      const { sendRecoveryIdEmail } = await import('./email-service');
      const emailSent = await sendRecoveryIdEmail(email, user.username, recoveryId);
      
      if (!emailSent) {
        console.error('Failed to send recovery ID email to:', email);
        return res.status(500).json({ message: "Failed to send recovery email. Please try again." });
      }
      
      res.json({
        message: "Recovery ID sent to your email! Check your inbox."
      });
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Verify recovery ID route
  app.post("/api/auth/verify-recovery-id", async (req, res) => {
    try {
      const { recoveryId } = req.body;
      
      if (!recoveryId) {
        return res.status(400).json({ message: "Recovery ID is required" });
      }
      
      // Find user by recovery ID
      const user = await storage.getUserByRecoveryId(recoveryId);
      if (!user) {
        return res.status(404).json({ message: "Invalid recovery ID" });
      }
      
      res.json({
        message: "Recovery ID verified",
        userId: user.id,
        username: user.username
      });
    } catch (error) {
      console.error("Verify recovery ID error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Reset password with recovery ID route
  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { recoveryId, newPassword } = req.body;
      
      if (!recoveryId || !newPassword) {
        return res.status(400).json({ message: "Recovery ID and new password are required" });
      }
      
      // Find user by recovery ID
      const user = await storage.getUserByRecoveryId(recoveryId);
      if (!user) {
        return res.status(404).json({ message: "Invalid recovery ID" });
      }
      
      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      
      // Update user's password and remove recovery ID for security
      await storage.updateUser(user.id, { 
        password: hashedPassword,
        recoveryId: null // Clear recovery ID after use
      });
      
      res.json({
        message: "Password reset successfully! You can now log in with your new password."
      });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Username recovery route (email + DOB verification)  
  app.post("/api/auth/forgot-username", async (req, res) => {
    try {
      const { email, dateOfBirth } = req.body;
      
      if (!email || !dateOfBirth) {
        return res.status(400).json({ message: "Email and date of birth are required" });
      }
      
      // Find user by email and date of birth
      const user = await storage.getUserByEmailAndDOB(email, dateOfBirth);
      if (!user) {
        return res.status(404).json({ message: "No account found with that email and date of birth" });
      }
      
      // Return only the username (no password)
      res.json({
        username: user.username
      });
    } catch (error) {
      console.error("Forgot username error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Password reset token validation and password update
  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).json({ message: "Token and new password are required" });
      }
      
      if (newPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters long" });
      }
      
      // Get reset token from database
      const resetRecord = await storage.getPasswordResetToken(token);
      if (!resetRecord) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }
      
      // Check if token is expired or already used
      if (resetRecord.used || new Date() > resetRecord.expiresAt) {
        return res.status(400).json({ message: "Reset token has expired or already been used" });
      }
      
      // Get user
      const user = await storage.getUser(resetRecord.userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      const encryptedOriginalPassword = encryptPassword(newPassword);
      
      // Update user password and store encrypted version
      await storage.updateUser(user.id, { 
        password: hashedPassword,
        profileImage: encryptedOriginalPassword
      });
      
      // Mark token as used
      await storage.deletePasswordResetToken(token);
      
      res.json({
        message: "Password successfully reset! You can now log in with your new password."
      });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Dedicated password retrieval endpoint for settings page
  app.post("/api/auth/get-password", async (req, res) => {
    try {
      const { userId } = req.body;
      
      if (!userId) {
        return res.status(400).json({ message: "User ID is required" });
      }
      
      // Get user by ID
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Try to decrypt password from profileImage field (legacy storage)
      let originalPassword = 'Password not recoverable';
      
      if (user.profileImage) {
        try {
          originalPassword = decryptPassword(user.profileImage);
        } catch (error) {
          console.error('Password decryption failed for user:', userId, error);
        }
      }
      
      // If no password in profileImage, check if password field exists and try to show it
      if (originalPassword === 'Password not recoverable' || originalPassword === 'Unable to decrypt password') {
        // For development/testing, show a placeholder
        originalPassword = 'Password not stored for recovery';
      }
      
      res.json({
        username: user.username,
        password: originalPassword
      });
    } catch (error) {
      console.error("Get password error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Friends API routes
  app.get('/api/friends/search', async (req, res) => {
    try {
      const { query, userId } = req.query;
      
      if (!query || !userId) {
        return res.status(400).json({ error: 'Query and userId are required' });
      }
      
      console.log(`[DEBUG] Friend search: query="${query}", currentUserId="${userId}"`);
      const results = await storage.searchUsers(String(query), String(userId));
      console.log(`[DEBUG] Friend search results:`, results.map(u => ({ id: u.id, username: u.username })));
      res.json(results);
    } catch (error: any) {
      console.error('Friend search error:', error);
      res.status(500).json({ error: 'Failed to search users: ' + error.message });
    }
  });

  app.post('/api/friends/request/:friendId', async (req, res) => {
    try {
      const { friendId } = req.params;
      const { userId } = req.body;
      
      if (!userId || !friendId) {
        return res.status(400).json({ error: 'UserId and friendId are required' });
      }
      
      const friendship = await storage.sendFriendRequest(userId, friendId);
      res.json(friendship);
    } catch (error: any) {
      console.error('Send friend request error:', error);
      res.status(500).json({ error: 'Failed to send friend request: ' + error.message });
    }
  });

  app.get('/api/friends/requests', async (req, res) => {
    try {
      const { userId } = req.query;
      
      if (!userId) {
        return res.status(400).json({ error: 'UserId is required' });
      }
      
      const requests = await storage.getFriendRequests(String(userId));
      res.json(requests);
    } catch (error: any) {
      console.error('Get friend requests error:', error);
      res.status(500).json({ error: 'Failed to get friend requests: ' + error.message });
    }
  });

  app.post('/api/friends/accept/:requestId', async (req, res) => {
    try {
      const { requestId } = req.params;
      
      const friendship = await storage.acceptFriendRequest(requestId);
      res.json(friendship);
    } catch (error: any) {
      console.error('Accept friend request error:', error);
      res.status(500).json({ error: 'Failed to accept friend request: ' + error.message });
    }
  });

  app.post('/api/friends/decline/:requestId', async (req, res) => {
    try {
      const { requestId } = req.params;
      
      const success = await storage.declineFriendRequest(requestId);
      res.json({ success });
    } catch (error: any) {
      console.error('Decline friend request error:', error);
      res.status(500).json({ error: 'Failed to decline friend request: ' + error.message });
    }
  });

  app.get('/api/friends/feed', async (req, res) => {
    try {
      const { userId } = req.query;
      
      if (!userId) {
        return res.status(400).json({ error: 'UserId is required' });
      }
      
      const feed = await storage.getFriendsFeed(String(userId));
      res.json(feed);
    } catch (error: any) {
      console.error('Get friends feed error:', error);
      res.status(500).json({ error: 'Failed to get friends feed: ' + error.message });
    }
  });

  app.get('/api/friends/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const friends = await storage.getFriends(userId);
      res.json(friends);
    } catch (error: any) {
      console.error('Get friends error:', error);
      res.status(500).json({ error: 'Failed to get friends: ' + error.message });
    }
  });

  app.delete('/api/friends/:userId/:friendId', async (req, res) => {
    try {
      const { userId, friendId } = req.params;
      
      const success = await storage.removeFriend(userId, friendId);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(500).json({ error: 'Failed to remove friend' });
      }
    } catch (error: any) {
      console.error('Remove friend error:', error);
      res.status(500).json({ error: 'Failed to remove friend: ' + error.message });
    }
  });

  app.get('/api/users/:userId/stats', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      const stats = await storage.getUserStats(userId);
      res.json({
        user: {
          id: user.id,
          username: user.username,
          profileImage: user.profileImage
        },
        stats
      });
    } catch (error: any) {
      console.error('Get user stats error:', error);
      res.status(500).json({ error: 'Failed to get user stats: ' + error.message });
    }
  });

  // Object storage routes for profile pictures
  app.post("/api/objects/upload", async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const { uploadURL, objectPath } = await objectStorageService.createUploadTarget();
      res.json({ uploadURL, objectPath });
    } catch (error) {
      console.error("Error creating upload URL:", error);
      res.status(500).json({ error: "Failed to create upload URL" });
    }
  });

  app.put("/api/objects/upload/:uploadToken", async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const { objectPath } = await objectStorageService.saveUploadedObject(req.params.uploadToken, req);
      res.status(200).json({ success: true, objectPath });
    } catch (error) {
      console.error("Error uploading object:", error);
      if (error instanceof InvalidUploadTokenError) {
        return res.status(400).json({ error: "Upload link expired. Please try again." });
      }
      res.status(500).json({ error: "Failed to upload object" });
    }
  });

  app.get("/objects/:objectPath(*)", async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    try {
      await objectStorageService.downloadObject(req.path, res);
    } catch (error) {
      console.error("Error accessing object:", error);
      if (error instanceof ObjectNotFoundError) {
        return res.sendStatus(404);
      }
      return res.sendStatus(500);
    }
  });

  // Profile picture update route
  app.put("/api/users/profile-image", async (req, res) => {
    try {
      const { userId, profileImageURL } = req.body;
      
      if (!userId || !profileImageURL) {
        return res.status(400).json({ error: "userId and profileImageURL are required" });
      }

      const objectStorageService = new ObjectStorageService();
      const objectPath = objectStorageService.normalizeObjectEntityPath(profileImageURL);
      
      // Update user's profile image in database
      await storage.updateUserProfileImage(userId, objectPath);

      res.json({ success: true, objectPath });
    } catch (error) {
      console.error("Error updating profile image:", error);
      res.status(500).json({ error: "Failed to update profile image" });
    }
  });

  // Delete user account (self-service only)
  app.delete("/api/users/:id", async (req, res) => {
    try {
      const { id: userIdFromPath } = req.params;
      
      // In a real app, you'd get the authenticated user ID from session/JWT
      // For now, we'll assume the request includes user authentication
      // and only allow users to delete their own accounts
      
      if (!userIdFromPath) {
        return res.status(400).json({ error: "User ID is required" });
      }

      // Get user data before deletion for email notification
      const user = await storage.getUser(userIdFromPath);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Send account deletion confirmation email before deleting the account
      if (user.email) {
        try {
          await sendAccountDeletionEmail(user.email, user.username);
          console.log(`Account deletion email sent to ${user.email} for user: ${user.username}`);
        } catch (emailError) {
          console.error("Failed to send account deletion email:", emailError);
          // Continue with deletion even if email fails
        }
      }

      // Call the cascade delete function
      const success = await storage.deleteUserCascade(userIdFromPath);
      
      if (success) {
        console.log(`User account deleted successfully: ${user.username} (${user.email || 'no email'})`);
        // Account successfully deleted
        res.status(204).send(); // 204 No Content for successful deletion
      } else {
        res.status(404).json({ error: "User not found or deletion failed" });
      }
    } catch (error) {
      console.error("Error deleting user account:", error);
      res.status(500).json({ error: "Failed to delete account" });
    }
  });

  // Social Posts API Routes
  
  // Create a new post
  app.post('/api/posts', async (req, res) => {
    try {
      const postData = insertPostSchema.parse(req.body);
      const post = await storage.createPost(postData);
      res.status(201).json(post);
    } catch (error: any) {
      console.error('Create post error:', error);
      res.status(500).json({ error: 'Failed to create post: ' + error.message });
    }
  });

  // Get feed posts for a user (workouts + social posts)
  app.get('/api/posts/feed/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      
      // Get user first to fetch interests
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Get social posts from friends, global feed, and user's own posts
      const friendsPosts = await storage.getFriendsPosts(userId);
      const userPosts = await storage.getUserPostsWithUserInfo(userId); // Add user's own posts with user info
      const userInterests = Array.isArray(user.interests) ? user.interests : [];
      const globalPosts = await storage.getGlobalFeedPosts(userInterests);
      
      // Get workout sessions from friends feed
      const workoutSessions = await storage.getFriendsFeed(userId);

      // Combine and sort by creation date (handle different date field names)
      const allPosts = [
        ...friendsPosts.map((post: any) => ({ ...post, type: 'social_post' })),
        ...userPosts.map((post: any) => ({ ...post, type: 'social_post' })), // Include user's own posts
        ...globalPosts.map((post: any) => ({ ...post, type: 'social_post' })),
        ...workoutSessions.map((session: any) => ({ ...session, type: 'workout_session' }))
      ].sort((a: any, b: any) => {
        const aDate = a.type === 'social_post' ? a.createdAt : a.startTime;
        const bDate = b.type === 'social_post' ? b.createdAt : b.startTime;
        return new Date(bDate).getTime() - new Date(aDate).getTime();
      });

      res.json(allPosts);
    } catch (error: any) {
      console.error('Get feed error:', error);
      res.status(500).json({ error: 'Failed to get feed: ' + error.message });
    }
  });

  // Get posts by a specific user
  app.get('/api/posts/user/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      const posts = await storage.getUserPosts(userId);
      res.json(posts);
    } catch (error: any) {
      console.error('Get user posts error:', error);
      res.status(500).json({ error: 'Failed to get user posts: ' + error.message });
    }
  });

  // Get all posts (for discovery)
  app.get('/api/posts', async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const posts = await storage.getPosts(limit);
      res.json(posts);
    } catch (error: any) {
      console.error('Get all posts error:', error);
      res.status(500).json({ error: 'Failed to get posts: ' + error.message });
    }
  });

  // Post likes endpoints
  app.post('/api/posts/:postId/like', async (req, res) => {
    try {
      const { postId } = req.params;
      const { userId } = req.body;
      
      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      // Check if user already liked this post
      const existingLikes = await storage.getPostLikes(postId);
      const hasLiked = existingLikes.some(like => like.userId === userId);
      
      if (hasLiked) {
        return res.status(409).json({ error: 'Post already liked' });
      }

      const like = await storage.createPostLike({ postId, userId });
      
      // Update post likes count
      const totalLikes = await storage.getPostLikes(postId);
      await db.update(posts).set({ likesCount: totalLikes.length }).where(eq(posts.id, postId));
      
      res.status(201).json(like);
    } catch (error: any) {
      console.error('Create like error:', error);
      res.status(500).json({ error: 'Failed to like post: ' + error.message });
    }
  });

  app.delete('/api/posts/:postId/like', async (req, res) => {
    try {
      const { postId } = req.params;
      const { userId } = req.body;
      
      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      const success = await storage.deletePostLike(postId, userId);
      
      if (!success) {
        return res.status(404).json({ error: 'Like not found' });
      }
      
      // Update post likes count
      const totalLikes = await storage.getPostLikes(postId);
      await db.update(posts).set({ likesCount: totalLikes.length }).where(eq(posts.id, postId));
      
      res.json({ message: 'Like removed successfully' });
    } catch (error: any) {
      console.error('Delete like error:', error);
      res.status(500).json({ error: 'Failed to unlike post: ' + error.message });
    }
  });

  app.get('/api/posts/:postId/likes', async (req, res) => {
    try {
      const { postId } = req.params;
      const likes = await storage.getPostLikes(postId);
      res.json(likes);
    } catch (error: any) {
      console.error('Get likes error:', error);
      res.status(500).json({ error: 'Failed to get likes: ' + error.message });
    }
  });

  // Post comments endpoints
  app.post('/api/posts/:postId/comments', async (req, res) => {
    try {
      const { postId } = req.params;
      const { userId, content } = req.body;
      
      if (!userId || !content) {
        return res.status(400).json({ error: 'User ID and content are required' });
      }
      
      if (content.length > 100) {
        return res.status(400).json({ error: 'Comment must be 100 characters or less' });
      }

      const comment = await storage.createPostComment({ postId, userId, content });
      
      // Update post comments count
      const totalComments = await storage.getPostComments(postId);
      await db.update(posts).set({ commentsCount: totalComments.length }).where(eq(posts.id, postId));
      
      // Get the user info for the comment
      const user = await storage.getUser(userId);
      const commentWithUser = {
        ...comment,
        username: user?.username || 'Unknown'
      };
      
      res.status(201).json(commentWithUser);
    } catch (error: any) {
      console.error('Create comment error:', error);
      res.status(500).json({ error: 'Failed to create comment: ' + error.message });
    }
  });

  app.get('/api/posts/:postId/comments', async (req, res) => {
    try {
      const { postId } = req.params;
      const comments = await storage.getPostComments(postId);
      
      // Get usernames for each comment
      const commentsWithUsers = await Promise.all(
        comments.map(async (comment) => {
          const user = await storage.getUser(comment.userId);
          return {
            ...comment,
            username: user?.username || 'Unknown'
          };
        })
      );
      
      res.json(commentsWithUsers);
    } catch (error: any) {
      console.error('Get comments error:', error);
      res.status(500).json({ error: 'Failed to get comments: ' + error.message });
    }
  });

  // Weekly Workout Plan routes
  app.get('/api/weekly-plans', async (req, res) => {
    try {
      const userId = req.query.userId as string;
      const weekStartDate = req.query.weekStartDate as string;
      
      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }
      
      if (!weekStartDate) {
        return res.status(400).json({ error: 'Week start date is required for week-scoped plans' });
      }
      
      let plan = await storage.getWeeklyPlan(userId);
      
      // If no plan exists, create one
      if (!plan) {
        plan = await storage.createWeeklyPlan(userId);
      }
      
      // Get the days for this plan - scoped by weekStartDate for independent weeks
      const days = await storage.getWeeklyPlanDays(plan.id, weekStartDate);
      
      res.json({ ...plan, days });
    } catch (error: any) {
      console.error('Get weekly plan error:', error);
      res.status(500).json({ error: 'Failed to get weekly plan: ' + error.message });
    }
  });

  app.put('/api/weekly-plans/:planId', async (req, res) => {
    try {
      const { planId } = req.params;
      const updates = req.body;
      
      const plan = await storage.updateWeeklyPlan(planId, updates);
      if (!plan) {
        return res.status(404).json({ error: 'Weekly plan not found' });
      }
      
      res.json(plan);
    } catch (error: any) {
      console.error('Update weekly plan error:', error);
      res.status(500).json({ error: 'Failed to update weekly plan: ' + error.message });
    }
  });

  app.put('/api/weekly-plans/:planId/days/:dayOfWeek', async (req, res) => {
    try {
      const { planId, dayOfWeek } = req.params;
      const { title, isRestDay, exercises, weekStartDate } = req.body;
      
      // weekStartDate is required for week-scoped day updates
      if (!weekStartDate) {
        return res.status(400).json({ error: 'Week start date is required for week-scoped plans' });
      }
      
      const day = await storage.createOrUpdateWeeklyPlanDay({
        weeklyPlanId: planId,
        dayOfWeek: parseInt(dayOfWeek),
        weekStartDate,
        title,
        isRestDay,
        exercises
      });
      
      res.json(day);
    } catch (error: any) {
      console.error('Update weekly plan day error:', error);
      res.status(500).json({ error: 'Failed to update day: ' + error.message });
    }
  });

  app.delete('/api/weekly-plans/:planId/days/:dayId', async (req, res) => {
    try {
      const { dayId } = req.params;
      
      const success = await storage.deleteWeeklyPlanDay(dayId);
      if (!success) {
        return res.status(404).json({ error: 'Day not found' });
      }
      
      res.json({ message: 'Day deleted successfully' });
    } catch (error: any) {
      console.error('Delete weekly plan day error:', error);
      res.status(500).json({ error: 'Failed to delete day: ' + error.message });
    }
  });

  // Weekly plan completions
  app.get('/api/weekly-plans/:planId/completions', async (req, res) => {
    try {
      const userId = req.query.userId as string;
      const weekStartDate = req.query.weekStartDate as string;
      
      if (!userId || !weekStartDate) {
        return res.status(400).json({ error: 'User ID and week start date are required' });
      }
      
      const completions = await storage.getWeeklyPlanCompletions(userId, weekStartDate);
      res.json(completions);
    } catch (error: any) {
      console.error('Get completions error:', error);
      res.status(500).json({ error: 'Failed to get completions: ' + error.message });
    }
  });

  app.post('/api/weekly-plans/:planId/completions', async (req, res) => {
    try {
      const { planId } = req.params;
      const { userId, weekStartDate, dayOfWeek, sessionId } = req.body;
      
      if (!userId || !weekStartDate || dayOfWeek === undefined) {
        return res.status(400).json({ error: 'User ID, week start date, and day of week are required' });
      }
      
      const completion = await storage.markDayComplete(planId, userId, weekStartDate, dayOfWeek, sessionId);
      res.status(201).json(completion);
    } catch (error: any) {
      console.error('Mark day complete error:', error);
      res.status(500).json({ error: 'Failed to mark day complete: ' + error.message });
    }
  });

  app.delete('/api/weekly-plans/:planId/completions', async (req, res) => {
    try {
      const { planId } = req.params;
      const { userId, weekStartDate, dayOfWeek } = req.body;
      
      if (!userId || !weekStartDate || dayOfWeek === undefined) {
        return res.status(400).json({ error: 'User ID, week start date, and day of week are required' });
      }
      
      const success = await storage.unmarkDayComplete(planId, userId, weekStartDate, dayOfWeek);
      if (!success) {
        return res.status(404).json({ error: 'Completion not found' });
      }
      
      res.json({ message: 'Completion removed successfully' });
    } catch (error: any) {
      console.error('Unmark day complete error:', error);
      res.status(500).json({ error: 'Failed to unmark day: ' + error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
