import { useState, useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/theme-context";
import { AnimatePresence } from "framer-motion";
import SplashScreen from "@/components/SplashScreen";
import Landing from "@/pages/landing";
import Home from "@/pages/home";
import Login from "@/pages/login";
import ForgotUsername from "@/pages/forgot-username";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import WorkoutSession from "@/pages/workout-session";
import WorkoutPreview from "@/pages/workout-preview";
import WorkoutSchedule from "@/pages/workout-schedule";
import ActiveWorkout from "@/pages/active-workout";
import History from "@/pages/history";
import Profile from "@/pages/profile";
import Friends from "@/pages/friends";
// import Social from "@/pages/social"; // Disabled for initial launch
import NotFound from "@/pages/not-found";
import AIWorkout from "@/pages/ai-workout";
import AiChat from "@/pages/ai-chat";
import RunningNew from "@/pages/running-new";
import RunningComplete from "@/pages/running-complete";
import RunningManual from "@/pages/running-manual";
import StandardRunning from "@/pages/standard-running";
import StandardRunningSession from "@/pages/standard-running-session";
import CardioWorkout from "@/pages/cardio-workout";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/app" component={Home} />
      <Route path="/home" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/forgot-username" component={ForgotUsername} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/workout/preview" component={WorkoutPreview} />
      <Route path="/workout/schedule" component={WorkoutSchedule} />
      <Route path="/workout/new" component={WorkoutSession} />
      <Route path="/workout/:sessionId" component={WorkoutSession} />
      <Route path="/active-workout" component={ActiveWorkout} />
      <Route path="/ai-workout" component={AIWorkout} />
      <Route path="/ai-chat" component={AiChat} />
      <Route path="/running/new" component={RunningNew} />
      <Route path="/running/complete" component={RunningComplete} />
      <Route path="/running/manual" component={RunningManual} />
      <Route path="/standard-running/new" component={StandardRunning} />
      <Route path="/standard-running/:activity/new" component={StandardRunningSession} />
      <Route path="/cardio" component={() => <CardioWorkout workoutId="" exerciseName="" />} />
      <Route path="/friends" component={Friends} />
      <Route path="/history" component={History} />
      <Route path="/progress" component={History} />
      <Route path="/profile" component={Profile} />
      {/* <Route path="/social" component={Social} /> Disabled for initial launch */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [showSplash, setShowSplash] = useState(true);

  useEffect(() => {
    // Check if this is the first visit in this session
    const hasSeenSplash = sessionStorage.getItem('hasSeenSplash');
    
    if (hasSeenSplash) {
      // If already seen in this session, don't show splash
      setShowSplash(false);
    } else {
      // Show splash for 4 seconds
      const timer = setTimeout(() => {
        setShowSplash(false);
        sessionStorage.setItem('hasSeenSplash', 'true');
      }, 4000);

      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <div className="min-h-screen bg-background text-foreground">
            <Toaster />
            <AnimatePresence mode="wait">
              {showSplash ? (
                <SplashScreen key="splash" />
              ) : (
                <Router key="main" />
              )}
            </AnimatePresence>
          </div>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
