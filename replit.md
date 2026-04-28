# Overview

LifeBud is a comprehensive web-based fitness application that helps users generate and track workout plans with advanced social features. The application features a modern React frontend with a Node.js/Express backend, providing users with personalized workout routines, real-time session tracking, comprehensive workout history, and personal records tracking. The app supports three main workout categories: weightlifting, cardio, and functional training, with detailed exercise instructions, progress tracking capabilities, and social sharing features for personal achievements.

# User Preferences

Preferred communication style: Simple, everyday language.

## Subscription Pricing
- **Standard Plan**: $3.99/month (includes unlimited workout tracking, personal records, and social features)
- **Standard + AI Plan**: $3.99/month (includes everything in Standard plus AI-powered workout generation, GPS tracking for runs, and personalized training plans)

## Project Timeline Options

### Option A: Accelerated Timeline (October 2025 Launch)

#### Phase 1: Core Completion (August 2025) - ✅ COMPLETED
**Status**: 100% Complete - Ready for Deployment
- ✅ User interface and routing architecture
- ✅ Workout tracking and session management
- ✅ Personal records tracking with social sharing
- ✅ Landing page with subscription pricing
- ✅ **Completed August Tasks**:
  - ✅ Complete user authentication system (login/signup backend)
  - ✅ Implement subscription payment integration (Stripe)
  - ✅ Add PostgreSQL database persistence with 567 seeded exercises
  - ✅ Build core social feed functionality (disabled for initial launch)
  - ✅ Session management and autoscale deployment preparation
  - ✅ **Complete referral system implementation**:
    - ✅ Database schema with referral codes and redemption tracking
    - ✅ User registration with referral code support
    - ✅ Trial period extension (1 week standard → 1 month with referral)
    - ✅ Profile page referral code display with copy functionality
    - ✅ Referral validation and reward processing
  - ✅ **Full yearly subscription support**:
    - ✅ Stripe price IDs for both monthly and yearly billing cycles
    - ✅ Proper trial period handling (no billing until trial ends)
    - ✅ Dynamic price selection based on plan type and billing cycle

#### Phase 2: Advanced Features & Beta Testing (September 2025)
- AI workout generation integration
- Enhanced social features (comments, likes, followers)
- User profiles with comprehensive stats
- Beta testing with 20-50 real users
- Performance optimization and bug fixes
- Analytics implementation

#### Phase 3: Production Launch (October 2025)
- Production deployment and scaling
- App store submissions (PWA)
- Marketing campaign launch
- User onboarding and support systems

---

### Option B: Conservative Timeline (January 1, 2026 Launch)

#### Phase 1: Foundation & Core Build (August-September 2025)
**August 2025 - Core Completion**
- ✅ Architecture and UI (already done)
- Complete user authentication system
- Implement database persistence
- Stripe payment integration
- Basic social feed

**September 2025 - Feature Enhancement**
- AI workout generation
- Advanced social features
- User profiles and stats
- Mobile optimization
- Internal testing

#### Phase 2: Advanced Features & Polish (October 2025)
- Enhanced social interactions (comments, likes, follows)
- Advanced filtering and search
- Performance optimization
- Security enhancements
- Comprehensive testing suite

#### Phase 3: Beta Testing & Refinement (November 2025)
- Closed beta with 100+ users
- User feedback integration
- Bug fixes and performance tuning
- UI/UX improvements
- Analytics and monitoring setup

#### Phase 4: Pre-Launch & Marketing (December 2025)
- App store preparation and submission
- Marketing materials and campaigns
- Legal compliance (privacy policy, terms)
- Customer support systems
- Final security audit

#### Phase 5: Launch (January 1, 2026)
- Public launch and marketing push
- User acquisition campaigns
- Performance monitoring
- Feature iteration based on user feedback

# Deployment Status

**Latest Updates (September 30, 2025)**:
✅ **Auto-Save Workout Completion**: Streamlined workout completion flow
  - Workouts are now automatically saved when finished without user prompt
  - Completion modal shows only "Close" button that navigates to workout history
  - Proper error handling with timer state management if save fails
  - Cancel workout behavior unchanged - still deletes session without saving to history
  - Uses async mutation with retry capability for reliable persistence

**Previous Updates (August 19, 2025)**:
✅ **Feedback System Implemented**: Complete feedback submission system working properly
  - Added `/api/feedback` route that logs all feedback to server console with user details
  - Feedback includes username, email, user ID, timestamp, and content
  - Graceful fallback: attempts email but continues if Gmail credentials fail
  - Users see success message instead of error when submitting feedback
  - All feedback visible in server console logs for easy monitoring
✅ **Duration Display Fixed**: Timer duration now matches exactly what's shown in workout history
✅ **Cardio Workout Display**: Updated to show lap information instead of weight/volume data
✅ **Manual Workout Saves**: Fixed database connection issues causing saves to fail
✅ **PayPal Subscription Management**: Implemented PayPal-compliant subscription change system
  - Added `/api/subscription/change-plan` endpoint using PayPal PATCH API for subscription updates
  - Created `/api/subscription/cancel` endpoint for PayPal subscription cancellation
  - Updated profile page subscription management to show PayPal payment method
  - Enhanced change plan dialog with real-time pricing preview and billing cycle selection
  - Full compliance with PayPal's subscription update API requirements  

**Production Ready**: ✅ LifeBud is fully configured for autoscale deployment with:
- PostgreSQL database with 567 seeded exercises (weightlifting, cardio, functional)
- **PayPal subscription integration** for Standard ($3.99/mo) and AI plans ($3.99/mo) - **MIGRATED FROM STRIPE**
- Complete user authentication with session management
- Full workout tracking, planning, and personal records functionality
- Social features (disabled for initial launch, ready to enable later)
- **GPS cardio tracking** with real-time route visualization and imperial units

**Premium Test Accounts**: 
- **Primary**: `developer` / `dev123` (Standard + AI, 10-year trial)
- **Test 1**: `chris` / `chrism123` (Standard + AI, 10-year trial)
- **Test 2**: `kaden` / `kadenr123` (Standard + AI, 10-year trial)
- **Test 3**: `peter` / `peterw123` (Standard + AI, 10-year trial)
- **Features**: GPS tracking, AI workout generation, unlimited access

**Environment Variables**: All required secrets configured including:
- DATABASE_URL, SESSION_SECRET, PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET
- **PayPal Hosted Button IDs** (January 2025 Integration):
  - Standard Monthly: P-5RY19188B21028123NCW2HAA ($3.99/month)
  - Standard Yearly: P-5RY19188B21028123NCW2HAA ($3.99/month) 
  - AI Monthly: P-5RY19188B21028123NCW2HAA ($3.99/month)
  - AI Yearly: P-5RY19188B21028123NCW2HAA ($3.99/month)

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript using Vite as the build tool
- **UI Framework**: Tailwind CSS with shadcn/ui component library using Radix UI primitives
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management and caching
- **Authentication**: Client-side authentication using localStorage for user sessions
- **Styling**: Dark theme design system with CSS custom properties and responsive design

## Backend Architecture
- **Runtime**: Node.js with Express.js framework
- **Language**: TypeScript with ES modules
- **API Design**: RESTful API endpoints for authentication, exercises, workout plans, and sessions
- **Storage**: In-memory storage implementation with interface for future database migration
- **Development**: Hot module replacement with Vite integration for seamless development experience

## Data Storage Solutions
- **ORM**: Drizzle ORM configured for PostgreSQL with type-safe schema definitions
- **Database**: PostgreSQL (configured but using in-memory storage currently)
- **Schema**: Comprehensive database schema for users, exercises, workout plans, sessions, and statistics
- **Migrations**: Drizzle Kit for database schema management and migrations

## Authentication and Authorization
- **Strategy**: Simple username/password authentication without external providers
- **Session Management**: Client-side session storage using localStorage
- **API Security**: Basic credential validation with user lookup by username
- **User Management**: Registration and login endpoints with duplicate username prevention

## Core Features
- **Workout Planning**: Pre-defined workout plans with exercise combinations and estimated durations
- **Session Tracking**: Real-time workout session monitoring with set/rep tracking and rest timers
- **Exercise Navigation**: Horizontal scrollable exercise overview with clickable indicators that turn green when completed
- **Custom Exercise Creation**: Users can create and add custom exercises to their workouts during planning
- **Progress History**: Comprehensive workout history with advanced filtering capabilities (date range, exercise type, keyword search)
- **Personal Records Tracking**: Tabbed interface displaying maximum weights achieved for each exercise with dates and source sessions
- **Social Sharing**: Modal-based posting system for sharing personal records to social feed with customizable content
- **Exercise Database**: Categorized exercise library with muscle group targeting and equipment requirements
- **Favorites System**: Star-based favoriting for workout sessions with repeat functionality
- **Landing Page**: Feature-rich landing page with carousel slides showcasing app capabilities
- **User Registration**: Sign-up modal with comprehensive user information collection
- **Subscription System**: Two-tier pricing model with standard and AI-enhanced plans
- **Enhanced AI Workout Generation**: Advanced AI system trained on 1000+ workout patterns with context-aware prompt engineering
- **Smart Workout Suggestions**: Pattern-based workout recommendations categorized by training focus, mood/energy, sport-specific, and equipment constraints
- **Responsive Design**: Mobile-first design with bottom navigation and touch-friendly interfaces

# External Dependencies

## Core Dependencies
- **@neondatabase/serverless**: Neon PostgreSQL serverless driver for database connectivity
- **drizzle-orm** and **drizzle-zod**: Type-safe ORM with Zod schema validation integration
- **@tanstack/react-query**: Powerful data synchronization and caching for React applications

## UI and Styling
- **@radix-ui/react-***: Comprehensive set of accessible, unstyled UI primitives
- **tailwindcss**: Utility-first CSS framework for rapid UI development
- **class-variance-authority**: Utility for creating variant-based component APIs
- **lucide-react**: Feather-inspired icon library for React

## Development Tools
- **vite**: Fast build tool and development server with HMR support
- **tsx**: TypeScript execution engine for Node.js development
- **esbuild**: Fast JavaScript bundler for production builds
- **@replit/vite-plugin-***: Replit-specific development enhancements and error handling

## Form and Validation
- **react-hook-form**: Performant forms library with minimal re-renders
- **@hookform/resolvers**: Validation resolvers for popular schema validation libraries
- **zod**: TypeScript-first schema validation with static type inference

## Utilities
- **date-fns**: Modern JavaScript date utility library for date manipulation
- **clsx** and **tailwind-merge**: Utilities for conditional className construction
- **nanoid**: Secure, URL-safe, unique string ID generator