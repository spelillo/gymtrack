import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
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
import { aiWorkoutEngine, type WorkoutPreferences } from "./ai-workout-engine";
import { generateChatWorkout } from "./ai-chat-service";
import { sendForgotUsernameEmail, sendPasswordResetEmail, sendEmail } from "./email-service";
import crypto from 'crypto';
import bcrypt from 'bcrypt';

// NOTE: This is a clean PayPal-only routes file, all Stripe references removed

export async function registerRoutes(app: Express): Promise<Server> {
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
      
      // Hash the password
      const hashedPassword = await bcrypt.hash(userData.password, 10);
      
      // Calculate trial period based on referral code
      const now = new Date();
      let trialEndsAt: Date;
      let referredByCode = null;
      
      if (referralCode) {
        // Check if referral code is valid
        const referrer = await storage.getUserByReferralCode(referralCode);
        if (referrer) {
          // Create user identifier from email (primary) or username as fallback
          const userIdentifier = userData.email || userData.username;
          
          // Check if this identifier has used this referral code in the past month
          const inCooldown = await storage.checkReferralCooldown(referralCode, userIdentifier);
          
          if (inCooldown) {
            console.log(`Referral code ${referralCode} is in cooldown for identifier: ${userIdentifier}`);
            // Still valid code but in cooldown - use standard trial
            trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
          } else {
            // Referral code is valid and not in cooldown - grant extended trial
            console.log(`Referral code ${referralCode} accepted for identifier: ${userIdentifier}`);
            trialEndsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
            referredByCode = referralCode;
          }
        } else {
          // Invalid referral code - use standard trial
          console.log(`Invalid referral code: ${referralCode}`);
          trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        }
      } else {
        // No referral code - use standard trial
        trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      }
      
      // Generate unique referral code for new user
      const newUserReferralCode = crypto.randomBytes(8).toString('hex').toUpperCase();
      
      // Create user with trial period
      const user = await storage.createUser({
        username: userData.username,
        password: hashedPassword,
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        dateOfBirth: userData.dateOfBirth,
        gender: userData.gender,
        fitnessLevel: userData.fitnessLevel,
        goals: userData.goals,
        interests: userData.interests,
        subscriptionStatus: 'trial',
        planType: 'standard',
        trialEndsAt,
        referralCode: newUserReferralCode,
        referredByCode
      });

      res.status(201).json({
        message: "Registration successful",
        user: { id: user.id, username: user.username },
        trialEndsAt: user.trialEndsAt,
        trialPeriodDays: referredByCode ? 30 : 7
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

      // Return user info including subscription status
      res.json({
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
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

  // PayPal subscription routes
  app.get('/api/get-paypal-plan', async (req, res) => {
    try {
      const { planType, billingCycle } = req.query;
      
      const paypalPlans = {
        'standard-monthly': 'P-6SE100919A456470ANCRDEZY',     // PROVIDED BY USER
        'standard-yearly': 'P-STANDARD-YEARLY-PLAN-ID',       // NEED THIS FROM USER
        'ai-monthly': 'P-AI-MONTHLY-PLAN-ID',                 // NEED THIS FROM USER  
        'ai-yearly': 'P-AI-YEARLY-PLAN-ID'                    // NEED THIS FROM USER
      };

      const planKey = `${planType}-${billingCycle}`;
      const paypalPlanId = paypalPlans[planKey as keyof typeof paypalPlans];

      if (!paypalPlanId) {
        return res.status(400).json({ error: 'Invalid plan type or billing cycle' });
      }

      res.json({ 
        planId: paypalPlanId,
        planType,
        billingCycle 
      });
    } catch (error) {
      console.error('PayPal plan lookup failed:', error);
      res.status(500).json({ error: 'Failed to get PayPal plan' });
    }
  });

  // Handle PayPal subscription approval
  app.post('/api/paypal-subscription-success', async (req, res) => {
    try {
      console.log('PayPal subscription success:', req.body);
      const { userId, subscriptionId, planType, billingCycle = 'monthly' } = req.body;
      
      if (!userId || !subscriptionId || !planType) {
        return res.status(400).json({ error: 'Missing required parameters' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Update user with PayPal subscription info
      await storage.updateUserPayPalInfo(userId, subscriptionId);
      await storage.updateUserSubscriptionStatus(userId, 'active', planType);

      // Handle referral bonuses
      if (user.referredByCode) {
        try {
          await storage.grantReferralReward(user.referredByCode, user.id);
          console.log(`Granted referral bonus for user ${user.username}`);
        } catch (bonusError) {
          console.error('Failed to grant referral bonus:', bonusError);
        }
      }

      res.json({
        success: true,
        message: 'Subscription activated successfully'
      });
    } catch (error) {
      console.error('PayPal subscription success failed:', error);
      res.status(500).json({ error: 'Failed to activate subscription' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}