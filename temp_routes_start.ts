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

// Scheduled workouts now use database storage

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
          // Invalid referral code, use standard 1-week trial
          trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        }
      } else {
        // 1 week trial for regular users
        trialEndsAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      }
      
      const user = await storage.createUser({
        ...userData,
        password: hashedPassword,
        trialEndsAt,
        referredByCode,
        subscriptionStatus: "trial"
      });
      
      // Generate referral code for new user
      const newReferralCode = await storage.generateUserReferralCode(user.id);
      
      // If they used a referral code, create redemption record
      if (referredByCode) {
        const referrer = await storage.getUserByReferralCode(referredByCode);
        if (referrer) {
          const userIdentifier = userData.email || userData.username;
          await storage.createReferralRedemption({
            referrerId: referrer.id,
            newUserId: user.id,
            referralCode: referredByCode,
            userIdentifier, // Track identifier for cooldown enforcement
            rewardGranted: false // Will be granted when they subscribe
          });
        }
      }
      
      res.json({ 
        user: { 
          id: user.id, 
          username: user.username, 
          streak: user.streak,
          referralCode: newReferralCode,
          trialEndsAt: user.trialEndsAt,
          subscriptionStatus: user.subscriptionStatus
        } 
      });
    } catch (error) {
      console.error('Registration error:', error);
      res.status(400).json({ message: "Invalid user data" });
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
      
      // Verify password using bcrypt
      const isPasswordValid = await bcrypt.compare(password, user.password);
      
      if (!isPasswordValid) {
        return res.status(401).json({ message: "Invalid credentials" });
      }
      
      res.json({ 
        user: { 
          id: user.id, 
          username: user.username, 
          streak: user.streak,
          subscriptionStatus: user.subscriptionStatus,
          planType: user.planType,
          email: user.email 
        } 
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  // Forgot Username endpoint
  app.post("/api/auth/forgot-username", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      const user = await storage.getUserByEmail(email);
      if (!user) {
        // Don't reveal if email exists for security
        return res.json({ message: "If this email is registered, you'll receive recovery instructions" });
      }
      
      const emailSent = await sendForgotUsernameEmail(email, user.username);
      if (!emailSent) {
        return res.status(500).json({ message: "Failed to send recovery email" });
      }
      
      res.json({ message: "If this email is registered, you'll receive recovery instructions" });
    } catch (error) {
      console.error("Forgot username error:", error);
      res.status(500).json({ message: "Something went wrong" });
    }
  });

  // Forgot Password endpoint  
  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }
      
      const user = await storage.getUserByEmail(email);
      if (!user) {
        // Don't reveal if email exists for security
        return res.json({ message: "If this email is registered, you'll receive password reset instructions" });
      }
      
      // Generate secure reset token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      
      // Save reset token to database
      await storage.createPasswordReset({
        userId: user.id,
        token: resetToken,
        expiresAt,
        used: false
      });
      
      const emailSent = await sendPasswordResetEmail(user.email!, user.username, resetToken);
      if (!emailSent) {
        return res.status(500).json({ message: "Failed to send password reset email" });
      }
      
      res.json({ message: "If this email is registered, you'll receive password reset instructions" });
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "Something went wrong" });
    }
  });

  // Reset Password endpoint
  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).json({ message: "Token and new password are required" });
      }
      
      const passwordReset = await storage.getPasswordReset(token);
      if (!passwordReset || passwordReset.used || passwordReset.expiresAt < new Date()) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }
      
      // Update user password
      await storage.updateUser(passwordReset.userId, { password: newPassword });
      
      // Mark token as used
      await storage.usePasswordReset(token);
      
      res.json({ message: "Password reset successful" });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "Something went wrong" });
    }
  });

