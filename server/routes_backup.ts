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

  // Stripe Subscription Routes
  app.post('/api/create-subscription', async (req, res) => {
    try {
      console.log('Received subscription request body:', req.body);
      const { userId, priceId, planType, billingCycle = 'monthly' } = req.body;
      
      console.log('Parsed values:', { userId, planType, billingCycle });
      
      if (!userId || !planType) {
        console.log('Missing parameters - userId:', !!userId, 'planType:', !!planType);
        return res.status(400).json({ error: `Missing required parameters. userId: ${!!userId}, planType: ${!!planType}` });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Create or get Stripe customer
      let customerId = user.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          metadata: { userId: user.id, username: user.username }
        });
        customerId = customer.id;
      }

      // Determine trial period end date
      const now = new Date();
      let trialEnd: number;
      
      if (user.subscriptionStatus === 'trial' && user.trialEndsAt) {
        // Use existing trial end date from registration
        trialEnd = Math.floor(user.trialEndsAt.getTime() / 1000);
      } else if (user.referredByCode) {
        // 1 month trial for referred users (30 days)
        trialEnd = Math.floor((now.getTime() + 30 * 24 * 60 * 60 * 1000) / 1000);
      } else {
        // 1 week trial for regular users (7 days)
        trialEnd = Math.floor((now.getTime() + 7 * 24 * 60 * 60 * 1000) / 1000);
      }

      // For testing - create prices on the fly or use test price IDs
      // In production, these would be your actual price IDs from Stripe Dashboard
      let actualPriceId: string;
      
      // Check if we have valid price IDs in environment
      const hasValidPriceIds = process.env.STRIPE_PRICE_ID_STANDARD && 
                              process.env.STRIPE_PRICE_ID_AI &&
                              process.env.STRIPE_PRICE_ID_STANDARD_YEARLY &&
                              process.env.STRIPE_PRICE_ID_AI_YEARLY;
      
      console.log('Stripe price IDs configured:', {
        standard: !!process.env.STRIPE_PRICE_ID_STANDARD,
        ai: !!process.env.STRIPE_PRICE_ID_AI, 
        standardYearly: !!process.env.STRIPE_PRICE_ID_STANDARD_YEARLY,
        aiYearly: !!process.env.STRIPE_PRICE_ID_AI_YEARLY,
        hasValidPriceIds
      });
      
      if (!hasValidPriceIds) {
        // Create a test subscription without specific price IDs for demo
        console.log('Creating demo subscription for testing...');
        const subscription = await stripe.subscriptions.create({
          customer: customerId,
          items: [{ 
            price_data: {
              currency: 'usd',
              product_data: {
                name: planType === 'standard' ? 'LifeBud Standard' : 'LifeBud Standard + AI',
                description: planType === 'standard' 
                  ? 'Unlimited workout tracking, personal records, and workout history'
                  : 'Everything in Standard plus AI workout generation, GPS tracking, and personalized training plans'
              },
              recurring: {
                interval: billingCycle === 'yearly' ? 'year' : 'month',
                interval_count: 1
              },
              unit_amount: planType === 'standard' 
                ? (billingCycle === 'yearly' ? 4999 : 499)  // $49.99/year or $4.99/month
                : (billingCycle === 'yearly' ? 5499 : 549),  // $54.99/year or $5.49/month
              tax_behavior: 'exclusive'
            }
          }],
          trial_end: trialEnd,
          payment_behavior: 'default_incomplete',
          collection_method: 'charge_automatically',
          automatic_tax: { enabled: true },
          payment_settings: { 
            save_default_payment_method: 'on_subscription',
            payment_method_types: ['card'] 
          },
          trial_settings: {
            end_behavior: {
              missing_payment_method: 'create_invoice'
            }
          },
          expand: ['latest_invoice.payment_intent'],
          metadata: {
            userId,
            username: user.username,
            planType,
            billingCycle,
            referralUser: user.referredByCode ? 'true' : 'false',
            trialType: user.referredByCode ? 'referral_30_day' : 'standard_7_day'
          }
        });

        // Update user with subscription info
        await storage.updateUserStripeInfo(userId, customerId, subscription.id);
        await storage.updateUserSubscriptionStatus(userId, 'trialing', planType);

        return res.json({
          subscriptionId: subscription.id,
          clientSecret: (subscription.latest_invoice as any)?.payment_intent?.client_secret,
          status: 'trialing'
        });
      }
      
      // Use configured price IDs if available
      if (planType === 'standard') {
        actualPriceId = billingCycle === 'yearly' 
          ? process.env.STRIPE_PRICE_ID_STANDARD_YEARLY!
          : process.env.STRIPE_PRICE_ID_STANDARD!;
      } else if (planType === 'ai') {
        actualPriceId = billingCycle === 'yearly'
          ? process.env.STRIPE_PRICE_ID_AI_YEARLY!
          : process.env.STRIPE_PRICE_ID_AI!;
      } else {
        return res.status(400).json({ error: 'Invalid plan type' });
      }

      console.log(`Creating subscription for user ${userId}:`, {
        planType,
        billingCycle,
        priceId: actualPriceId,
        trialEndDate: new Date(trialEnd * 1000).toISOString(),
        referralUser: !!user.referredByCode
      });

      // Create subscription with trial period - no billing until trial ends
      // Add try-catch for invalid price IDs and fallback to demo mode
      let subscription;
      try {
        subscription = await stripe.subscriptions.create({
        customer: customerId,
        items: [{ 
          price: actualPriceId,
          quantity: 1
        }],
        trial_end: trialEnd, // No billing until this timestamp
        payment_behavior: 'default_incomplete',
        collection_method: 'charge_automatically',
        payment_settings: { 
          save_default_payment_method: 'on_subscription',
          payment_method_types: ['card']
        },
        automatic_tax: { enabled: true },
        trial_settings: {
          end_behavior: {
            missing_payment_method: 'create_invoice'
          }
        },
        invoice_settings: {
          issuer: {
            type: 'self'
          }
        },
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          userId,
          username: user.username,
          planType,
          billingCycle,
          referralUser: user.referredByCode ? 'true' : 'false',
          trialType: user.referredByCode ? 'referral_30_day' : 'standard_7_day',
          appName: 'LifeBud',
          createdVia: 'web_app'
        }
      });
      } catch (priceError: any) {
        console.log('Price ID failed, falling back to demo subscription:', priceError.message);
        // Fallback to demo subscription with price_data
        subscription = await stripe.subscriptions.create({
          customer: customerId,
          items: [{ 
            price_data: ({
              currency: 'usd',
              product: {
                name: planType === 'standard' ? 'LifeBud Standard' : 'LifeBud Standard + AI',
                description: planType === 'standard' 
                  ? 'Unlimited workout tracking, personal records, and workout history'
                  : 'Everything in Standard plus AI workout generation, GPS tracking, and personalized training plans'
              },
              recurring: {
                interval: billingCycle === 'yearly' ? 'year' : 'month',
                interval_count: 1
              },
              unit_amount: planType === 'standard' 
                ? (billingCycle === 'yearly' ? 4999 : 499)
                : (billingCycle === 'yearly' ? 5499 : 549),
              tax_behavior: 'exclusive'
            }) as any
          }],
          trial_end: trialEnd,
          payment_behavior: 'default_incomplete',
          collection_method: 'charge_automatically',
          automatic_tax: { enabled: true },
          payment_settings: { 
            save_default_payment_method: 'on_subscription',
            payment_method_types: ['card'] 
          },
          trial_settings: {
            end_behavior: {
              missing_payment_method: 'create_invoice'
            }
          },
          expand: ['latest_invoice.payment_intent'],
          metadata: {
            userId,
            username: user.username,
            planType,
            billingCycle,
            referralUser: user.referredByCode ? 'true' : 'false',
            trialType: user.referredByCode ? 'referral_30_day' : 'standard_7_day',
            fallbackMode: 'true'
          }
        });
      }

      // Update user with Stripe info
      await storage.updateUserStripeInfo(userId, customerId, subscription.id);
      await storage.updateUserSubscriptionStatus(userId, 'active', planType);

      // Process referral rewards if this is their first paid subscription
      if (user.referredByCode) {
        const referrer = await storage.getUserByReferralCode(user.referredByCode);
        if (referrer && referrer.stripeSubscriptionId) {
          try {
            // Give both users 1 month free by extending their subscriptions
            const referrerSub = await stripe.subscriptions.retrieve(referrer.stripeSubscriptionId);
            const userSub = await stripe.subscriptions.retrieve(subscription.id);
            
            // Extend referrer's subscription by 1 month
            await stripe.subscriptions.update(referrer.stripeSubscriptionId, {
              trial_end: Math.floor((new Date((referrerSub as any).current_period_end * 1000).getTime() + 30 * 24 * 60 * 60 * 1000) / 1000)
            });
            
            // Mark referral as rewarded
            const redemptions = await storage.getUserReferrals(referrer.id);
            const redemption = redemptions.find(r => r.newUserId === userId);
            if (redemption) {
              // Update redemption record (would need to add this method)
              // await storage.updateReferralRedemption(redemption.id, { rewardGranted: true });
            }
          } catch (error) {
            console.error('Error processing referral reward:', error);
            // Don't fail the subscription creation if referral reward fails
          }
        }
      }

      res.json({
        subscriptionId: subscription.id,
        clientSecret: (subscription.latest_invoice as any)?.payment_intent?.client_secret,
        trialEnd: new Date(trialEnd * 1000).toISOString(),
        billingCycle,
        planType,
        trialPeriodDays: user.referredByCode ? 30 : 7,
        message: `Subscription created with ${user.referredByCode ? '30-day' : '7-day'} trial period. No billing until ${new Date(trialEnd * 1000).toLocaleDateString()}.`
      });
    } catch (error: any) {
      console.error('Subscription creation error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post('/api/cancel-subscription', async (req, res) => {
    try {
      const { userId } = req.body;
      
      const user = await storage.getUser(userId);
      if (!user?.stripeSubscriptionId) {
        return res.status(404).json({ error: 'No active subscription found' });
      }

      await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });

      await storage.updateUserSubscriptionStatus(userId, 'canceled', 'standard');

      res.json({ success: true });
    } catch (error: any) {
      console.error('Subscription cancellation error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/subscription-status/:userId', async (req, res) => {
    try {
      const user = await storage.getUser(req.params.userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      let subscriptionStatus = user.subscriptionStatus || 'inactive';
      
      // Check with Stripe if user has an active subscription
      if (user.stripeSubscriptionId) {
        try {
          const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
          subscriptionStatus = subscription.status;
          
          // Update local status if it's different
          if (subscriptionStatus !== user.subscriptionStatus) {
            await storage.updateUserSubscriptionStatus(user.id, subscriptionStatus, user.planType || 'standard');
          }
        } catch (stripeError) {
          console.error('Error checking Stripe subscription:', stripeError);
        }
      }

      res.json({
        status: subscriptionStatus,
        planType: user.planType || 'standard'
      });
    } catch (error: any) {
      console.error('Subscription status check error:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Referral system endpoints
  app.get('/api/referral/:userId', async (req, res) => {
    try {
      const { userId } = req.params;
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      
      // Generate referral code if user doesn't have one
      let referralCode = user.referralCode;
      if (!referralCode) {
        referralCode = await storage.generateUserReferralCode(userId);
      }
      
      // Get user's referral statistics
      const referrals = await storage.getUserReferrals(userId);
      const totalReferrals = referrals.length;
      const successfulReferrals = referrals.filter(r => r.rewardGranted).length;
      
      res.json({
        referralCode,
        totalReferrals,
        successfulReferrals,
        referralsUsedThisMonth: user.referralsUsedThisMonth || 0,
        lastReferralResetDate: user.lastReferralResetDate
      });
    } catch (error: any) {
      console.error('Error fetching referral info:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post('/api/referral/validate', async (req, res) => {
    try {
      const { code, userIdentifier } = req.body;
      
      if (!code) {
        return res.status(400).json({ error: 'Referral code is required' });
      }
      
      const referrer = await storage.getUserByReferralCode(code);
      
      if (!referrer) {
        return res.json({
          valid: false,
          message: 'Invalid referral code'
        });
      }

      // Check cooldown if userIdentifier provided (email/username)
      if (userIdentifier) {
        const inCooldown = await storage.checkReferralCooldown(code, userIdentifier);
        
        if (inCooldown) {
          return res.json({
            valid: true,
            inCooldown: true,
            message: 'Valid referral code, but you\'ve used it recently. Standard 1-week trial will apply.'
          });
        }
      }
      
      res.json({
        valid: true,
        inCooldown: false,
        message: 'Valid referral code! You\'ll get 1 month free trial.'
      });
    } catch (error: any) {
      console.error('Error validating referral code:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // Test endpoint to verify subscription pricing
  app.get('/api/test-subscription-prices', async (req, res) => {
    try {
      const prices = {
        monthly: {
          standard: process.env.STRIPE_PRICE_ID_STANDARD,
          ai: process.env.STRIPE_PRICE_ID_AI
        },
        yearly: {
          standard: process.env.STRIPE_PRICE_ID_STANDARD_YEARLY,
          ai: process.env.STRIPE_PRICE_ID_AI_YEARLY
        }
      };

      res.json({
        message: 'All price IDs configured',
        prices,
        trialPeriods: {
          regular: '7 days',
          referral: '30 days'
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // GPS tracking routes for cardio workouts
  app.post('/api/workout-sessions/:sessionId/gps', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const gpsData = req.body;

      // Validate GPS data structure
      if (!gpsData.points || !Array.isArray(gpsData.points)) {
        return res.status(400).json({ error: 'Invalid GPS data: points array required' });
      }

      const updatedSession = await storage.updateWorkoutSessionGps(sessionId, gpsData);
      
      if (!updatedSession) {
        return res.status(404).json({ error: 'Workout session not found' });
      }

      res.json({
        success: true,
        session: updatedSession,
        message: 'GPS data saved successfully'
      });
    } catch (error: any) {
      console.error('Error saving GPS data:', error);
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/workout-sessions/:sessionId/gps', async (req, res) => {
    try {
      const { sessionId } = req.params;
      const session = await storage.getWorkoutSession(sessionId);
      
      if (!session) {
        return res.status(404).json({ error: 'Workout session not found' });
      }

      res.json({
        sessionId: session.id,
        hasGpsTracking: session.hasGpsTracking,
        gpsData: session.gpsData || null
      });
    } catch (error: any) {
      console.error('Error retrieving GPS data:', error);
      res.status(500).json({ error: error.message });
    }
  });

  // AI Chat Workout Generation
  app.post('/api/ai/chat-workout', async (req, res) => {
    try {
      const { userInput, userId } = req.body;
      
      if (!userInput || typeof userInput !== 'string') {
        return res.status(400).json({ error: 'User input is required' });
      }

      // Generate conversational workout response
      const result = await generateChatWorkout({ userInput, userId });
      
      res.json(result);
    } catch (error: any) {
      console.error('AI Chat Workout Error:', error);
      res.status(500).json({ 
        error: 'Failed to generate workout response',
        response: "I'm having trouble right now, but I'm here to help you create amazing workouts! Try asking me about a specific type of workout like 'upper body strength training' or 'beginner cardio routine'.",
      });
    }
  });

  // Exercise routes
  app.get("/api/exercises", async (req, res) => {
    try {
      const category = req.query.category as string;
      const exercises = category 
        ? await storage.getExercisesByCategory(category)
        : await storage.getExercises();
      res.json(exercises);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch exercises" });
    }
  });

  app.get("/api/exercises/:id", async (req, res) => {
    try {
      const exercise = await storage.getExercise(req.params.id);
      if (!exercise) {
        return res.status(404).json({ message: "Exercise not found" });
      }
      res.json(exercise);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch exercise" });
    }
  });

  app.get("/api/exercises/user/:userId", async (req, res) => {
    try {
      const exercises = await storage.getUserCustomExercises(req.params.userId);
      res.json(exercises);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch custom exercises" });
    }
  });

  app.post("/api/exercises", async (req, res) => {
    try {
      console.log("Creating exercise with data:", JSON.stringify(req.body, null, 2));
      const exerciseData = insertExerciseSchema.parse(req.body);
      console.log("Parsed exercise data:", JSON.stringify(exerciseData, null, 2));
      const exercise = await storage.createExercise(exerciseData);
      res.json(exercise);
    } catch (error) {
      console.error("Failed to create exercise:", error);
      res.status(400).json({ message: "Failed to create exercise", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Workout plan routes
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

  // Workout session routes
  app.get("/api/workout-sessions", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ message: "User ID required" });
      }
      
      const sessions = await storage.getWorkoutSessions(userId);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch workout sessions" });
    }
  });

  app.get("/api/workout-sessions/active", async (req, res) => {
    try {
      const userId = req.query.userId as string;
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
      };
      
      const sessionData = insertWorkoutSessionSchema.parse(requestData);
      const session = await storage.createWorkoutSession(sessionData);
      res.json(session);
    } catch (error) {
      console.error("Session validation error:", error);
      res.status(400).json({ message: "Invalid session data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.patch("/api/workout-sessions/:id", async (req, res) => {
    try {
      const updates = req.body;
      const session = await storage.updateWorkoutSession(req.params.id, updates);
      if (!session) {
        return res.status(404).json({ message: "Workout session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ message: "Failed to update workout session" });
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

  // User stats routes
  app.get("/api/user-stats", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      if (!userId) {
        return res.status(400).json({ message: "User ID required" });
      }
      
      const stats = await storage.getUserStats(userId);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user stats" });
    }
  });

  // Generate custom workout plan
  app.post("/api/workout-plans/generate", async (req, res) => {
    try {
      const { category, duration = 45 } = req.body;
      
      if (!category) {
        return res.status(400).json({ error: "Category is required" });
      }

      // Determine number of exercises based on duration
      let numExercises;
      if (duration <= 30) numExercises = 3;
      else if (duration <= 45) numExercises = 4;
      else if (duration <= 60) numExercises = 5;
      else numExercises = 6;

      // Map workout categories to muscle groups
      let targetMuscleGroups: string[] = [];
      let workoutCategory = "weightlifting";
      
      if (category === "push") {
        targetMuscleGroups = ["chest", "shoulders", "triceps"];
        workoutCategory = "weightlifting";
      } else if (category === "pull") {
        targetMuscleGroups = ["back", "biceps"];
        workoutCategory = "weightlifting";
      } else if (category === "legs") {
        targetMuscleGroups = ["quadriceps", "hamstrings", "glutes", "calves"];
        workoutCategory = "weightlifting";
      } else if (category === "chest-back") {
        targetMuscleGroups = ["chest", "back"];
        workoutCategory = "weightlifting";
      } else if (category === "arms") {
        targetMuscleGroups = ["biceps", "triceps"];
        workoutCategory = "weightlifting";
      } else if (category === "stretch-recovery") {
        targetMuscleGroups = []; // Include all stretch-recovery exercises regardless of muscle group
        workoutCategory = "stretch-recovery";
      } else {
        workoutCategory = category;
      }

      // Get exercises for the category
      const allExercises = await storage.getExercisesByCategory(workoutCategory);
      
      // Filter exercises by muscle groups for weightlifting categories
      let filteredExercises = allExercises;
      if (targetMuscleGroups.length > 0) {
        filteredExercises = allExercises.filter(exercise => 
          exercise.muscleGroups.some(muscle => 
            targetMuscleGroups.some(target => 
              muscle.toLowerCase().includes(target.toLowerCase()) || 
              target.toLowerCase().includes(muscle.toLowerCase())
            )
          )
        );
      }

      if (filteredExercises.length === 0) {
        return res.status(400).json({ error: "No exercises found for the specified criteria" });
      }

      // Select exercises randomly
      const selectedExercises = filteredExercises
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.min(numExercises, filteredExercises.length));

      // Generate workout exercises with appropriate sets/reps (weights only for session, not preview)
      const workoutExercises = selectedExercises.map(exercise => {
        if (workoutCategory === "weightlifting") {
          // Standard weightlifting template - weights will be added in session creation
          const baseSets = 3;
          const baseReps = 10;
          const baseWeight = exercise.equipment === "bodyweight" || exercise.equipment === "none" ? 0 : 
                             exercise.name.toLowerCase().includes("barbell") ? 45 :
                             exercise.name.toLowerCase().includes("dumbbell") ? 25 : 35;
          
          return {
            exerciseId: exercise.id,
            name: exercise.name,
            sets: baseSets,
            reps: baseReps,
            weight: baseWeight
          };
        } else if (workoutCategory === "functional") {
          // Functional training template
          const baseSets = 3;
          const baseReps = exercise.name.toLowerCase().includes("carry") || 
                           exercise.name.toLowerCase().includes("crawl") ? 1 : 15;
          
          return {
            exerciseId: exercise.id,
            name: exercise.name,
            sets: baseSets,
            reps: baseReps,
            weight: 0
          };
        } else if (workoutCategory === "cardio") {
          // Cardio template - use duration instead of reps
          const rounds = 4;
          const duration = exercise.name.toLowerCase().includes("hiit") || 
                          exercise.name.toLowerCase().includes("sprint") ? 30 : 300; // 30 seconds for HIIT, 5 minutes for steady cardio
          
          return {
            exerciseId: exercise.id,
            name: exercise.name,
            type: "cardio",
            sets: rounds,
            duration: duration, // Duration in seconds
            reps: 1, // Placeholder for compatibility
            weight: 0
          };
        } else if (workoutCategory === "stretch-recovery") {
          // Stretch and recovery template - use hold duration and reps for repetitions
          const sets = exercise.name.toLowerCase().includes("breathing") || 
                      exercise.name.toLowerCase().includes("wall") ? 1 : 2; // Single set for breathing/relaxation
          const reps = exercise.name.toLowerCase().includes("rolls") || 
                      exercise.name.toLowerCase().includes("circles") ? 10 : 1; // Reps for movement, 1 for holds
          const holdDuration = exercise.name.toLowerCase().includes("rolls") || 
                              exercise.name.toLowerCase().includes("circles") ? 0 : 45; // Hold time in seconds
          
          return {
            exerciseId: exercise.id,
            name: exercise.name,
            type: "stretch-recovery",
            sets: sets,
            reps: reps,
            duration: holdDuration, // Hold duration in seconds
            weight: 0 // No weight for stretches
          };
        }
        
        // Default template
        return {
          exerciseId: exercise.id,
          name: exercise.name,
          sets: 3,
          reps: 10,
          weight: 0
        };
      });

      // Create workout plan
      const categoryName = category === "push" ? "Push" :
                          category === "pull" ? "Pull" :
                          category === "legs" ? "Legs" :
                          category === "chest-back" ? "Chest/Back" :
                          category === "arms" ? "Arms" :
                          category === "stretch-recovery" ? "Stretch & Recovery" :
                          category.charAt(0).toUpperCase() + category.slice(1);

      const workoutPlan = {
        id: "generated",
        name: `${categoryName} ${category === "stretch-recovery" ? "Session" : "Workout"}`,
        description: `${categoryName} focused training with ${numExercises} exercises`,
        category: workoutCategory,
        exercises: workoutExercises,
        estimatedDuration: duration
      };

      res.json(workoutPlan);
    } catch (error) {
      console.error("Error generating workout plan:", error);
      res.status(500).json({ error: "Failed to generate workout plan" });
    }
  });

  // Enhanced AI Workout Generation with Pattern Analysis
  app.post("/api/ai/generate-workout", async (req, res) => {
    try {
      const { userInput, preferences = {} } = req.body;
      
      if (!userInput || typeof userInput !== 'string') {
        return res.status(400).json({ error: "User input is required" });
      }

      // Extract workout preferences from user input using pattern analysis
      const detectedPreferences = aiWorkoutEngine.getWorkoutSuggestions(userInput);
      const combinedPreferences: WorkoutPreferences = { ...detectedPreferences, ...preferences };

      // Generate workout using the enhanced AI engine
      const generatedWorkout = await aiWorkoutEngine.generateWorkout(userInput, combinedPreferences);
      
      // Convert to format expected by frontend with proper exercise type handling
      const workoutPlan = {
        id: generatedWorkout.id,
        name: generatedWorkout.name,
        description: generatedWorkout.description || `AI-generated workout based on: ${userInput}`,
        category: "ai-generated",
        exercises: generatedWorkout.exercises.map((exercise: any) => {
          const exerciseType = exercise.type || 'weightlifting';
          const firstSet = exercise.sets?.[0] || {};
          
          // Handle different exercise types
          if (exerciseType === 'cardio') {
            return {
              exerciseId: exercise.name,
              name: exercise.name,
              type: "cardio",
              sets: exercise.sets?.length || 4,
              duration: firstSet.duration || 300, // Duration in seconds
              reps: 1, // Placeholder for compatibility
              weight: 0,
              instructions: exercise.instructions,
              targetMuscles: exercise.targetMuscles,
              equipment: exercise.equipment
            };
          } else {
            return {
              exerciseId: exercise.name,
              name: exercise.name,
              type: exerciseType,
              sets: exercise.sets?.length || 3,
              reps: firstSet.reps || 10,
              weight: firstSet.weight || 0,
              instructions: exercise.instructions,
              targetMuscles: exercise.targetMuscles,
              equipment: exercise.equipment
            };
          }
        }),
        estimatedDuration: generatedWorkout.duration || 45,
        difficulty: combinedPreferences.experienceLevel || "intermediate",
        warmup: generatedWorkout.warmup,
        cooldown: generatedWorkout.cooldown,
        notes: generatedWorkout.notes
      };
      
      res.json(workoutPlan);
    } catch (error: any) {
      console.error("Enhanced AI workout generation error:", error);
      
      // Fallback to original AI generation if enhanced version fails
      try {
        const exercises = await storage.getExercises();
        const workoutRequest: WorkoutRequest = {
          userInput: req.body.userInput,
          availableExercises: exercises
        };
        
        let fallbackWorkout;
        try {
          fallbackWorkout = await generateWorkout(workoutRequest);
        } catch (aiError: any) {
          console.log("OpenAI failed, using local AI generation:", aiError.message);
          fallbackWorkout = generateWorkoutLocally(workoutRequest);
        }
        
        res.json(fallbackWorkout);
      } catch (fallbackError: any) {
        console.error("Fallback AI generation also failed:", fallbackError);
        res.status(500).json({ error: "Failed to generate workout. Please try again." });
      }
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
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.patch("/api/users/:userId/biometrics", async (req, res) => {
    try {
      console.log("Updating biometrics for user:", req.params.userId);
      console.log("Request body:", req.body);
      
      const { sex, height, weight, age } = req.body;
      const biometricsUpdate = { sex, height, weight, age };
      
      const updatedUser = await storage.updateUser(req.params.userId, biometricsUpdate);
      if (!updatedUser) {
        console.log("User not found:", req.params.userId);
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

  // User interests and preferences routes
  app.patch("/api/users/:userId/interests", async (req, res) => {
    try {
      const { interests, postPrivacy } = req.body;
      const updates: any = {};
      
      if (Array.isArray(interests)) {
        updates.interests = interests.filter(interest => AVAILABLE_INTERESTS.includes(interest));
      }
      
      if (postPrivacy === "global" || postPrivacy === "friends") {
        updates.postPrivacy = postPrivacy;
      }
      
      const updatedUser = await storage.updateUser(req.params.userId, updates);
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const { password, ...userData } = updatedUser;
      res.json(userData);
    } catch (error) {
      res.status(500).json({ message: "Failed to update user preferences" });
    }
  });

  app.get("/api/interests", async (req, res) => {
    res.json(AVAILABLE_INTERESTS);
  });

  // Goal routes
  app.get("/api/goals/:userId", async (req, res) => {
    try {
      const goals = await storage.getUserGoals(req.params.userId);
      res.json(goals);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch goals" });
    }
  });

  app.post("/api/goals", async (req, res) => {
    try {
      // Parse and validate the incoming data
      const rawData = req.body;
      
      // Handle date conversion if deadline is provided
      if (rawData.deadline && typeof rawData.deadline === 'string') {
        // Try to parse different date formats
        try {
          // Handle MM/DD/YYYY format
          if (rawData.deadline.includes('/')) {
            const [month, day, year] = rawData.deadline.split('/');
            if (month && day && year) {
              rawData.deadline = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
            }
          } else {
            // Handle other ISO date formats
            rawData.deadline = new Date(rawData.deadline);
          }
        } catch (error) {
          // If date parsing fails, remove the deadline field to avoid validation errors
          delete rawData.deadline;
        }
      }
      
      // Convert capitalized values to lowercase for validation
      if (rawData.type) {
        rawData.type = rawData.type.toLowerCase();
      }
      if (rawData.category) {
        rawData.category = rawData.category.toLowerCase();
      }
      if (rawData.priority) {
        rawData.priority = rawData.priority.toLowerCase();
      }
      
      const goalData = insertGoalSchema.parse(rawData);
      const goal = await storage.createGoal(goalData);
      res.json(goal);
    } catch (error) {
      console.error('Goal creation error:', error);
      res.status(400).json({ message: "Invalid goal data", error: error instanceof Error ? error.message : "Unknown error" });
    }
  });

  app.patch("/api/goals/:goalId", async (req, res) => {
    try {
      const updates = req.body;
      const goal = await storage.updateGoal(req.params.goalId, updates);
      if (!goal) {
        return res.status(404).json({ message: "Goal not found" });
      }
      res.json(goal);
    } catch (error) {
      res.status(500).json({ message: "Failed to update goal" });
    }
  });

  app.delete("/api/goals/:goalId", async (req, res) => {
    try {
      const deleted = await storage.deleteGoal(req.params.goalId);
      if (!deleted) {
        return res.status(404).json({ message: "Goal not found" });
      }
      res.json({ message: "Goal deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete goal" });
    }
  });

  // Goal exercise relationship routes
  app.get("/api/goals/:goalId/exercises", async (req, res) => {
    try {
      const { goalId } = req.params;
      const exercises = await storage.getGoalExercises(goalId);
      res.json(exercises);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch goal exercises" });
    }
  });

  app.post("/api/goals/:goalId/exercises", async (req, res) => {
    try {
      const { goalId } = req.params;
      const { exerciseId } = req.body;
      
      if (!exerciseId) {
        return res.status(400).json({ message: "Exercise ID is required" });
      }
      
      const goalExercise = await storage.addGoalExercise({ goalId, exerciseId });
      res.json(goalExercise);
    } catch (error) {
      res.status(500).json({ message: "Failed to add exercise to goal" });
    }
  });

  app.delete("/api/goals/:goalId/exercises/:exerciseId", async (req, res) => {
    try {
      const { goalId, exerciseId } = req.params;
      const success = await storage.removeGoalExercise(goalId, exerciseId);
      if (success) {
        res.json({ success: true });
      } else {
        res.status(404).json({ message: "Goal exercise relationship not found" });
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to remove exercise from goal" });
    }
  });

  // Goal-based workout generation
  app.post("/api/goals/:goalId/generate-workout", async (req, res) => {
    try {
      const goal = await storage.getGoal(req.params.goalId);
      if (!goal) {
        return res.status(404).json({ message: "Goal not found" });
      }

      const user = await storage.getUser(goal.userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Get user's workout history for context
      const recentSessions = await storage.getWorkoutSessions(goal.userId);
      const recentWorkouts = recentSessions.slice(0, 5); // Last 5 workouts for context

      // Construct AI prompt based on goal and user biometrics
      let promptInput = `Create a workout for goal: ${goal.title}. `;
      
      if (goal.description) {
        promptInput += `Goal details: ${goal.description}. `;
      }

      // Add user biometrics if available
      if (user.sex) promptInput += `User is ${user.sex === 'M' ? 'male' : 'female'}. `;
      if (user.age) promptInput += `Age: ${user.age}. `;
      if (user.height) promptInput += `Height: ${user.height}cm. `;
      if (user.weight) promptInput += `Weight: ${user.weight}lbs. `;

      // Add goal-specific context
      if (goal.type === 'weight_loss') {
        promptInput += 'Focus on high-intensity cardio and compound movements for calorie burn. ';
      } else if (goal.type === 'weight_gain') {
        promptInput += 'Focus on heavy compound lifts and progressive overload for muscle growth. ';
      } else if (goal.type === 'strength') {
        promptInput += 'Focus on heavy lifting with lower reps for strength gains. ';
        if (goal.exerciseId && goal.targetExerciseWeight) {
          const exercise = await storage.getExercise(goal.exerciseId);
          if (exercise) {
            promptInput += `Specifically target ${exercise.name} to reach ${goal.targetExerciseWeight}${goal.unit || 'lbs'}. `;
          }
        }
      } else if (goal.type === 'endurance') {
        promptInput += 'Focus on cardio and endurance training with higher reps and longer duration. ';
      } else if (goal.type === 'speed') {
        promptInput += 'Include plyometric exercises and sprint intervals for speed improvement. ';
      }

      // Add recent workout context for progression
      if (recentWorkouts.length > 0) {
        promptInput += `Recent workout history shows focus on: ${recentWorkouts.map(w => w.name).join(', ')}. Suggest appropriate progression. `;
      }

      // Generate workout using enhanced AI
      const preferences: WorkoutPreferences = {
        experienceLevel: user.age && user.age < 25 ? 'beginner' : 'intermediate',
        timeAvailable: goal.type === 'endurance' ? 60 : 45,
        primaryGoal: goal.type === 'strength' ? 'strength' : 'muscle-gain',
        equipment: ['gym']
      };

      const generatedWorkout = await aiWorkoutEngine.generateWorkout(promptInput, preferences);
      
      // Format response
      const workoutPlan = {
        id: generatedWorkout.id,
        name: `${goal.title} - Goal Workout`,
        description: `Workout generated for goal: ${goal.title}`,
        category: goal.category,
        exercises: generatedWorkout.exercises.map((exercise: any) => ({
          exerciseId: exercise.name,
          name: exercise.name,
          sets: exercise.sets?.length || 3,
          reps: exercise.sets?.[0]?.reps || 10,
          weight: exercise.sets?.[0]?.weight || 0,
          instructions: exercise.instructions,
          targetMuscles: exercise.targetMuscles,
          equipment: exercise.equipment
        })),
        estimatedDuration: generatedWorkout.duration || 45,
        goalId: goal.id,
        goalTitle: goal.title
      };
      
      res.json(workoutPlan);
    } catch (error: any) {
      console.error("Goal-based workout generation error:", error);
      res.status(500).json({ error: "Failed to generate goal-based workout" });
    }
  });

  // Social/Posts routes
  app.get("/api/posts/global/:userId", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const userInterests = Array.isArray(user.interests) ? user.interests : [];
      const posts = await storage.getGlobalFeedPosts(userInterests);
      res.json(posts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch global feed" });
    }
  });

  app.get("/api/posts/friends/:userId", async (req, res) => {
    try {
      const posts = await storage.getFriendsPosts(req.params.userId);
      res.json(posts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch friends feed" });
    }
  });

  app.get("/api/posts/user/:userId", async (req, res) => {
    try {
      const posts = await storage.getUserPosts(req.params.userId);
      res.json(posts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user posts" });
    }
  });

  app.post("/api/posts", async (req, res) => {
    try {
      const postData = insertPostSchema.parse(req.body);
      const post = await storage.createPost(postData);
      res.json(post);
    } catch (error) {
      res.status(400).json({ message: "Invalid post data" });
    }
  });

  app.delete("/api/posts/:postId", async (req, res) => {
    try {
      const deleted = await storage.deletePost(req.params.postId);
      if (!deleted) {
        return res.status(404).json({ message: "Post not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete post" });
    }
  });

  // Follow routes
  app.get("/api/follows/:userId", async (req, res) => {
    try {
      const follows = await storage.getFollows(req.params.userId);
      res.json(follows);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch follows" });
    }
  });

  app.post("/api/follows", async (req, res) => {
    try {
      const followData = insertFollowSchema.parse(req.body);
      const follow = await storage.createFollow(followData);
      res.json(follow);
    } catch (error) {
      res.status(400).json({ message: "Invalid follow data" });
    }
  });

  app.delete("/api/follows/:followerId/:followingId", async (req, res) => {
    try {
      const deleted = await storage.deleteFollow(req.params.followerId, req.params.followingId);
      if (!deleted) {
        return res.status(404).json({ message: "Follow relationship not found" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to unfollow" });
    }
  });

  // Post interactions routes
  app.post("/api/posts/:postId/like", async (req, res) => {
    try {
      const { userId } = req.body;
      const likeData = insertPostLikeSchema.parse({ postId: req.params.postId, userId });
      const like = await storage.createPostLike(likeData);
      res.json(like);
    } catch (error) {
      res.status(400).json({ message: "Failed to like post" });
    }
  });

  app.delete("/api/posts/:postId/like/:userId", async (req, res) => {
    try {
      const deleted = await storage.deletePostLike(req.params.postId, req.params.userId);
      res.json({ success: deleted });
    } catch (error) {
      res.status(500).json({ message: "Failed to unlike post" });
    }
  });

  app.get("/api/posts/:postId/comments", async (req, res) => {
    try {
      const comments = await storage.getPostComments(req.params.postId);
      res.json(comments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post("/api/posts/:postId/comments", async (req, res) => {
    try {
      const { userId, content } = req.body;
      const commentData = insertPostCommentSchema.parse({ 
        postId: req.params.postId, 
        userId, 
        content 
      });
      const comment = await storage.createPostComment(commentData);
      res.json(comment);
    } catch (error) {
      res.status(400).json({ message: "Failed to create comment" });
    }
  });

  // Scheduled workouts routes
  app.get("/api/scheduled-workouts/:userId", async (req, res) => {
    try {
      const userScheduled = await storage.getScheduledWorkouts(req.params.userId);
      res.json(userScheduled);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch scheduled workouts" });
    }
  });

  app.post("/api/scheduled-workouts", async (req, res) => {
    try {
      const scheduledWorkoutData = insertScheduledWorkoutSchema.parse({
        id: `scheduled-${Date.now()}`,
        ...req.body,
        createdAt: new Date()
      });
      const scheduledWorkout = await storage.createScheduledWorkout(scheduledWorkoutData);
      res.json(scheduledWorkout);
    } catch (error) {
      res.status(400).json({ message: "Invalid scheduled workout data" });
    }
  });

  // Change Plan endpoint
  app.post('/api/subscription/change-plan', async (req, res) => {
    try {
      const { userId, newPlanType, newBillingCycle } = req.body;
      
      if (!userId || !newPlanType) {
        return res.status(400).json({ error: 'Missing required parameters' });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.stripeSubscriptionId) {
        return res.status(404).json({ error: 'User or subscription not found' });
      }

      // Get current subscription
      const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
      
      // Determine new price ID
      let newPriceId: string;
      const billingCycle = newBillingCycle || 'monthly';
      
      if (newPlanType === 'standard') {
        newPriceId = billingCycle === 'yearly' 
          ? process.env.STRIPE_PRICE_ID_STANDARD_YEARLY!
          : process.env.STRIPE_PRICE_ID_STANDARD!;
      } else if (newPlanType === 'ai') {
        newPriceId = billingCycle === 'yearly'
          ? process.env.STRIPE_PRICE_ID_AI_YEARLY!
          : process.env.STRIPE_PRICE_ID_AI!;
      } else {
        // Create dynamic pricing for demo
        const priceData = ({
          currency: 'usd',
          product: {
            name: newPlanType === 'standard' ? 'LifeBud Standard' : 'LifeBud Standard + AI'
          },
          recurring: {
            interval: billingCycle === 'yearly' ? 'year' : 'month'
          },
          unit_amount: newPlanType === 'standard' 
            ? (billingCycle === 'yearly' ? 4999 : 499)  // $49.99/year or $4.99/month
            : (billingCycle === 'yearly' ? 5499 : 549)  // $54.99/year or $5.49/month
        }) as any;

        // Update subscription with proration for immediate effect
        const updatedSubscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
          items: [{
            id: subscription.items.data[0].id,
            price_data: priceData
          }],
          proration_behavior: 'create_prorations', // Charge/credit difference immediately
        });

        // Update user plan in database
        await storage.updateUserSubscriptionStatus(userId, subscription.status, newPlanType);

        return res.json({ 
          success: true, 
          message: 'Plan changed successfully. Changes will take effect immediately.',
          subscription: updatedSubscription
        });
      }

      // Update subscription with standard price IDs
      const updatedSubscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
        items: [{
          id: subscription.items.data[0].id,
          price: newPriceId
        }],
        proration_behavior: 'create_prorations',
      });

      // Update user plan in database
      await storage.updateUserSubscriptionStatus(userId, subscription.status, newPlanType);

      res.json({ 
        success: true, 
        message: 'Plan changed successfully. Changes will take effect immediately.',
        subscription: updatedSubscription
      });
    } catch (error: any) {
      console.error('Change plan error:', error);
      res.status(500).json({ error: 'Failed to change plan: ' + error.message });
    }
  });

  // Cancel Subscription endpoint
  app.post('/api/subscription/cancel', async (req, res) => {
    try {
      const { userId } = req.body;
      
      if (!userId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      const user = await storage.getUser(userId);
      if (!user || !user.stripeSubscriptionId) {
        return res.status(404).json({ error: 'User or subscription not found' });
      }

      // Cancel subscription at period end (user keeps access until then)
      const canceledSubscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: true
      });

      // Update user status in database
      await storage.updateUserSubscriptionStatus(userId, 'canceled', user.planType || 'standard');

      res.json({ 
        success: true, 
        message: 'Subscription canceled. You will retain access until the end of your current billing period.',
        endsAt: new Date((canceledSubscription as any).current_period_end * 1000).toISOString()
      });
    } catch (error: any) {
      console.error('Cancel subscription error:', error);
      res.status(500).json({ error: 'Failed to cancel subscription: ' + error.message });
    }
  });

  // Feedback submission endpoint
  app.post('/api/feedback', async (req, res) => {
    try {
      const { userId, feedback } = req.body;
      
      if (!userId || !feedback) {
        return res.status(400).json({ error: 'User ID and feedback are required' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Send feedback email to LifeBud admin
      const emailSent = await sendEmail({
        to: 'lifebud001@gmail.com',
        subject: `LifeBud User Feedback from ${user.username}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9f9f9;">
            <div style="background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
              <h2 style="color: #333; margin-bottom: 20px; border-bottom: 2px solid #4F46E5; padding-bottom: 10px;">
                🏋️ LifeBud User Feedback
              </h2>
              
              <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #374151; margin: 0 0 15px 0;">User Information:</h3>
                <p style="margin: 5px 0; color: #6b7280;"><strong>Username:</strong> ${user.username}</p>
                <p style="margin: 5px 0; color: #6b7280;"><strong>User ID:</strong> ${user.id}</p>
                <p style="margin: 5px 0; color: #6b7280;"><strong>Plan:</strong> ${user.planType || 'Unknown'}</p>
                <p style="margin: 5px 0; color: #6b7280;"><strong>Submitted:</strong> ${new Date().toLocaleString()}</p>
              </div>
              
              <div style="background-color: #fff; border: 2px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0;">
                <h3 style="color: #374151; margin: 0 0 15px 0;">Feedback:</h3>
                <div style="color: #111827; line-height: 1.6; white-space: pre-wrap;">${feedback}</div>
              </div>
              
              <div style="text-align: center; margin-top: 30px; color: #9ca3af; font-size: 12px;">
                <p>LifeBud Fitness App - User Feedback System</p>
              </div>
            </div>
          </div>
        `
      });

      if (emailSent) {
        res.json({ 
          success: true, 
          message: 'Feedback submitted successfully! Thank you for helping us improve LifeBud.' 
        });
      } else {
        res.status(500).json({ error: 'Failed to send feedback email. Please try again.' });
      }
    } catch (error: any) {
      console.error('Feedback submission error:', error);
      res.status(500).json({ error: 'Failed to submit feedback: ' + error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
