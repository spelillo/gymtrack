import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Play, Timer, Target, Dumbbell } from "lucide-react";
import BottomNav from "@/components/bottom-nav";
import { useAuth } from "@/hooks/use-auth";
import { WorkoutSessionPage } from "@/pages/workout-session";

export default function ActiveWorkout() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  // Check for active workout session
  const { data: activeSession, isLoading, isError } = useQuery({
    queryKey: [`/api/workout-sessions/active/${user?.id}`],
    enabled: !!user?.id,
    refetchInterval: 5000, // Check every 5 seconds
    retry: 3,
    staleTime: 1000, // Consider data stale after 1 second
  });

  // Add debugging
  console.log('Active Workout - activeSession:', activeSession, 'isLoading:', isLoading, 'isError:', isError);

  // If there's an active session, show the workout session component
  if (activeSession && !isLoading) {
    return <WorkoutSessionPage existingSessionData={activeSession} />;
  }

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Timer className="w-8 h-8 mx-auto mb-2 animate-spin text-secondary" />
          <p className="text-muted-foreground">Checking for active workout...</p>
        </div>
      </div>
    );
  }

  // Default state when no workout is active
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card px-4 py-4 card-shadow relative z-10">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground">Active Workout</h1>
          <p className="text-sm text-muted-foreground">No workout in progress</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-20 px-4 pt-6">
        <div className="max-w-md mx-auto space-y-6">
          {/* Status Card */}
          <Card className="bg-card card-shadow text-center">
            <CardHeader className="pb-4">
              <div className="mx-auto w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4">
                <Dumbbell className="w-8 h-8 text-muted-foreground" />
              </div>
              <CardTitle className="text-xl">Ready to Workout?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                You don't have any active workout sessions. Start a new workout to track your progress!
              </p>
              
              <div className="grid grid-cols-3 gap-4 py-4">
                <div className="text-center">
                  <div className="w-12 h-12 bg-secondary/20 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Timer className="w-6 h-6 text-secondary" />
                  </div>
                  <p className="text-xs text-muted-foreground">Track Time</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Target className="w-6 h-6 text-accent" />
                  </div>
                  <p className="text-xs text-muted-foreground">Set Goals</p>
                </div>
                <div className="text-center">
                  <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-2">
                    <Dumbbell className="w-6 h-6 text-primary" />
                  </div>
                  <p className="text-xs text-muted-foreground">Log Sets</p>
                </div>
              </div>

              <Button 
                onClick={() => setLocation("/app")}
                className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90 h-12"
                size="lg"
              >
                <Play className="w-5 h-5 mr-2" />
                Start Workout
              </Button>
              
              <p className="text-xs text-muted-foreground">
                Navigate to Home to browse workout plans and start your session
              </p>
            </CardContent>
          </Card>

        </div>
      </main>

      <BottomNav currentPage="active-workout" />
    </div>
  );
}