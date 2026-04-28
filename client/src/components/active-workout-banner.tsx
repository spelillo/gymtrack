import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useTimer } from "@/hooks/use-timer";
import { useToast } from "@/hooks/use-toast";
import { Play, Pause, Square, Clock, Dumbbell } from "lucide-react";
import type { WorkoutSession } from "@shared/schema";

interface ActiveWorkoutBannerProps {
  userId: string;
}

export default function ActiveWorkoutBanner({ userId }: ActiveWorkoutBannerProps) {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isPaused, setIsPaused] = useState(false);

  // Query for active workout session
  const { data: activeSession } = useQuery<WorkoutSession>({
    queryKey: [`/api/workout-sessions/active`, userId],
    enabled: !!userId,
    refetchInterval: 5000, // Refetch every 5 seconds to keep data fresh
  });

  // Timer for the active workout
  const { seconds: workoutTimer, start: startTimer, pause: pauseTimer } = useTimer(
    activeSession?.totalDuration || 0, 
    true
  );

  // Start timer when active session loads
  useEffect(() => {
    if (activeSession && !isPaused) {
      startTimer();
    }
  }, [activeSession, isPaused, startTimer]);

  // Mutation to update workout session
  const updateSessionMutation = useMutation({
    mutationFn: async ({ updates }: { updates: any }) => {
      if (!activeSession) return;
      const response = await apiRequest("PATCH", `/api/workout-sessions/${activeSession.id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/workout-sessions/active`, userId] });
    },
  });

  // Mutation to complete/stop workout
  const completeWorkoutMutation = useMutation({
    mutationFn: async () => {
      if (!activeSession) return;
      const response = await apiRequest("PATCH", `/api/workout-sessions/${activeSession.id}`, {
        isActive: false,
        completedAt: new Date().toISOString(),
        totalDuration: workoutTimer,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/workout-sessions/active`, userId] });
      queryClient.invalidateQueries({ queryKey: [`/api/workout-sessions`, userId] });
      toast({
        title: "Workout Completed!",
        description: "Great job! Your workout has been saved.",
      });
    },
  });

  const handlePause = () => {
    setIsPaused(true);
    pauseTimer();
    updateSessionMutation.mutate({
      updates: { totalDuration: workoutTimer }
    });
  };

  const handleResume = () => {
    setIsPaused(false);
    startTimer();
  };

  const handleStop = () => {
    completeWorkoutMutation.mutate();
  };

  const handleMinimizedClick = () => {
    setLocation(`/workout/${activeSession?.id}`);
  };

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getCurrentExerciseName = () => {
    if (!activeSession?.exercises?.length) return "Loading...";
    
    // Find the first incomplete exercise or default to first exercise
    const currentExercise = activeSession.exercises.find(ex => 
      ex.sets.some(set => !set.completed)
    ) || activeSession.exercises[0];
    
    return currentExercise?.name || "Unknown Exercise";
  };

  // Don't render if no active session
  if (!activeSession) return null;

  return (
    <Card className="mx-4 mb-2 bg-primary/10 border-primary/20">
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          {/* Left side - Workout info */}
          <div 
            className="flex items-center space-x-3 flex-1 cursor-pointer" 
            onClick={handleMinimizedClick}
          >
            <div className="flex items-center space-x-2">
              <Dumbbell className="w-5 h-5 text-primary" />
              <div>
                <div className="text-sm font-semibold text-foreground">Active Workout</div>
                <div className="text-xs text-muted-foreground">
                  {getCurrentExerciseName()}
                </div>
              </div>
            </div>
            
            {/* Timer */}
            <div className="flex items-center space-x-1">
              <Clock className="w-4 h-4 text-primary" />
              <span className="text-sm font-mono font-semibold text-primary">
                {formatTime(workoutTimer)}
              </span>
            </div>
          </div>

          {/* Right side - Controls */}
          <div className="flex items-center space-x-2">
            {!isPaused ? (
              <Button
                variant="ghost"
                size="icon"
                onClick={handlePause}
                className="h-8 w-8 rounded-full bg-yellow-500/20 hover:bg-yellow-500/30 text-yellow-600"
              >
                <Pause className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                onClick={handleResume}
                className="h-8 w-8 rounded-full bg-green-500/20 hover:bg-green-500/30 text-green-600"
              >
                <Play className="w-4 h-4" />
              </Button>
            )}
            
            <Button
              variant="ghost"
              size="icon"
              onClick={handleStop}
              className="h-8 w-8 rounded-full bg-red-500/20 hover:bg-red-500/30 text-red-600"
            >
              <Square className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}