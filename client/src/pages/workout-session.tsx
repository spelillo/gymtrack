import { useEffect, useState, useRef } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Pause, Play, X, SkipForward, SkipBack, ChevronDown, ChevronUp, Plus, Check, Trash2, Star } from "lucide-react";
import { useTimer } from "@/hooks/use-timer";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import SetTracker from "@/components/set-tracker";
import AddExerciseModal from "@/components/AddExerciseModal";
import BottomNav from "@/components/bottom-nav";

import type { WorkoutSession, WorkoutPlan, Exercise } from "@shared/schema";

interface WorkoutSessionPageProps {
  existingSessionData?: WorkoutSession;
}

function WorkoutSessionPage({ existingSessionData }: WorkoutSessionPageProps) {
  const [, params] = useRoute("/workout/:sessionId");
  const [match] = useRoute("/workout/new");
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [currentSetIndex, setCurrentSetIndex] = useState(0);
  const [sessionData, setSessionData] = useState<WorkoutSession | null>(null);
  const [expandedExercises, setExpandedExercises] = useState<Set<number>>(new Set());
  const [isWorkoutCompleted, setIsWorkoutCompleted] = useState(false);
  const [completedExercises, setCompletedExercises] = useState<Set<number>>(new Set());
  const [showAddExerciseModal, setShowAddExerciseModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false); // Track if finish is in progress
  const sessionCreationAttempted = useRef(false); // Use ref to prevent multiple session creations
  
  // Favorite exercises state - syncs with Exercise Library
  const [favoriteExercises, setFavoriteExercises] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('favoriteExercises');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });
  
  const toggleFavoriteExercise = (exerciseId: string) => {
    const wasAlreadyFavorite = favoriteExercises.has(exerciseId);
    setFavoriteExercises(prev => {
      const newFavorites = new Set(prev);
      if (newFavorites.has(exerciseId)) {
        newFavorites.delete(exerciseId);
      } else {
        newFavorites.add(exerciseId);
      }
      localStorage.setItem('favoriteExercises', JSON.stringify(Array.from(newFavorites)));
      return newFavorites;
    });
    toast({
      title: wasAlreadyFavorite ? "Removed from Favorites" : "Added to Favorites",
      description: "Exercise saved to your Exercise Library favorites",
    });
  };
  
  // PERSISTENT TIMER: Survives browser/app closures
  const [workoutTimer, setWorkoutTimer] = useState(0);
  const [timerInterval, setTimerInterval] = useState<NodeJS.Timeout | null>(null);
  const [isTimerPaused, setIsTimerPaused] = useState(false);
  
  // Helper functions for persistent timer storage
  const getTimerStorageKey = (sessionId: string) => `workout_timer_${sessionId}`;
  
  const saveTimerState = (sessionId: string, startTime: number, totalPausedTime: number, isPaused: boolean, pauseStartTime?: number) => {
    const timerState = {
      startTime,
      totalPausedTime,
      isPaused,
      pauseStartTime: pauseStartTime || null,
      lastUpdated: Date.now()
    };
    localStorage.setItem(getTimerStorageKey(sessionId), JSON.stringify(timerState));
  };
  
  const getTimerState = (sessionId: string) => {
    const stored = localStorage.getItem(getTimerStorageKey(sessionId));
    return stored ? JSON.parse(stored) : null;
  };
  
  const clearTimerState = (sessionId: string) => {
    localStorage.removeItem(getTimerStorageKey(sessionId));
  };

  // Helper functions for persistent exercise position storage
  const getExercisePositionStorageKey = (sessionId: string) => `workout_exercise_${sessionId}`;
  
  const saveExercisePosition = (sessionId: string, exerciseIndex: number, setIndex: number) => {
    const positionState = {
      exerciseIndex,
      setIndex,
      lastUpdated: Date.now()
    };
    localStorage.setItem(getExercisePositionStorageKey(sessionId), JSON.stringify(positionState));
  };
  
  const getExercisePosition = (sessionId: string) => {
    const stored = localStorage.getItem(getExercisePositionStorageKey(sessionId));
    return stored ? JSON.parse(stored) : null;
  };
  
  const clearExercisePosition = (sessionId: string) => {
    localStorage.removeItem(getExercisePositionStorageKey(sessionId));
  };

  // Calculate current exercise index based on completion status
  const calculateCurrentExerciseIndex = (exercises: any[]) => {
    // Find the first exercise that isn't fully completed
    for (let i = 0; i < exercises.length; i++) {
      const exercise = exercises[i];
      const hasIncompleteSet = exercise.sets.some((set: any) => !set.completed);
      if (hasIncompleteSet) {
        return i;
      }
    }
    // If all exercises are complete, return the last one
    return Math.max(0, exercises.length - 1);
  };
  
  const startWorkoutTimer = () => {
    if (timerInterval) clearInterval(timerInterval);
    const interval = setInterval(() => {
      if (!isWorkoutCompleted && sessionData?.id) {
        const timerState = getTimerState(sessionData.id);
        if (timerState) {
          const now = Date.now();
          const totalElapsed = Math.floor((now - timerState.startTime) / 1000);
          const currentTimer = totalElapsed - timerState.totalPausedTime;
          setWorkoutTimer(currentTimer);
        }
      }
    }, 1000);
    setTimerInterval(interval);
    setIsTimerPaused(false);
  };
  
  const pauseWorkoutTimer = () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      setTimerInterval(null);
    }
    setIsTimerPaused(true);
    
    // Save pause state to localStorage
    if (sessionData?.id) {
      const timerState = getTimerState(sessionData.id);
      if (timerState) {
        saveTimerState(
          sessionData.id,
          timerState.startTime,
          timerState.totalPausedTime,
          true,
          Date.now()
        );
      }
    }
  };
  
  const resumeWorkoutTimer = () => {
    setIsTimerPaused(false);
    
    // Update paused time in localStorage
    if (sessionData?.id) {
      const timerState = getTimerState(sessionData.id);
      if (timerState && timerState.pauseStartTime) {
        const pauseDuration = Math.floor((Date.now() - timerState.pauseStartTime) / 1000);
        saveTimerState(
          sessionData.id,
          timerState.startTime,
          timerState.totalPausedTime + pauseDuration,
          false
        );
      }
    }
    
    if (!timerInterval) {
      startWorkoutTimer();
    }
  };

  // ALL HOOKS MUST BE DECLARED BEFORE CONDITIONAL LOGIC TO AVOID REACT HOOKS VIOLATIONS
  const currentUser = user;
  const sessionId = params?.sessionId;
  const isNewSession = match || sessionId === "new";
  
  // Get planId from URL params for new sessions
  const urlParams = new URLSearchParams(window.location.search);
  const planId = urlParams.get("planId");
  const generatedPlanParam = urlParams.get("plan");

  // Fetch workout plan for new sessions
  const { data: workoutPlan, isLoading: planLoading } = useQuery<WorkoutPlan>({
    queryKey: ["/api/workout-plans", planId],
    enabled: isNewSession && !!planId && !!user?.id, // Add user check to enabled condition
  });

  // Fetch existing session data
  const { data: existingSession, isLoading: sessionLoading, error: sessionError } = useQuery<WorkoutSession>({
    queryKey: [`/api/workout-sessions/${sessionId}`],
    enabled: !isNewSession && !!sessionId && !!user?.id, // Add user check to enabled condition
  });

  // Fetch available exercises for AddExerciseModal
  const { data: systemExercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  // Fetch user's custom exercises
  const { data: customExercises = [] } = useQuery<Exercise[]>({
    queryKey: [`/api/exercises/user/${user?.id}`],
    enabled: !!user?.id,
  });

  // Combine system and custom exercises
  const availableExercises = [...systemExercises, ...customExercises];

  // Fetch exercises for the workout
  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
    enabled: !!user?.id, // Add user check to enabled condition
  });

  // Create new session mutation
  const createSessionMutation = useMutation({
    mutationFn: async (sessionData: any) => {
      const response = await apiRequest("POST", "/api/workout-sessions", sessionData);
      return response.json();
    },
    onSuccess: (newSession) => {
      console.log("Session created successfully:", newSession);
      setSessionData(newSession);
      queryClient.invalidateQueries({ queryKey: ["/api/workout-sessions", currentUser?.id] });
    },
    onError: (error) => {
      console.error("Session creation failed:", error);
    },
  });

  // Update session mutation
  const updateSessionMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      console.log("Updating session with:", { id, updates });
      const response = await apiRequest("PATCH", `/api/workout-sessions/${id}`, updates);
      const result = await response.json();
      console.log("Session update result:", result);
      return result;
    },
    onSuccess: (data) => {
      console.log("Session update successful:", data);
      queryClient.invalidateQueries({ queryKey: ["/api/workout-sessions", currentUser?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/personal-records"] });
    },
    onError: (error) => {
      console.error("Session update failed:", error);
      toast({
        title: "Save Failed",
        description: "Failed to save workout. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Parse generated plan if available - MOVE BEFORE HOOKS
  const generatedPlan = generatedPlanParam ? (() => {
    try {
      return JSON.parse(decodeURIComponent(generatedPlanParam));
    } catch (e) {
      return null;
    }
  })() : null;
  
  // Get the plan to use (either from API or generated)
  const planToUse = generatedPlan || workoutPlan;

  // Helper function to map exercise category to exerciseType
  const mapCategoryToExerciseType = (category: string): string => {
    if (category === 'cardio') return 'cardio';
    if (category === 'stretch-recovery') return 'stretch';
    return 'weights'; // weightlifting and functional both use weights
  };

  // ALL useEffect HOOKS MUST BE DECLARED BEFORE CONDITIONAL LOGIC
  // Initialize session data - use ref to prevent infinite loops
  useEffect(() => {
    // Only run if user is authenticated
    if (!user?.id) return;
    
    // Handle new session creation - only create once when all conditions are met
    if (isNewSession && 
        planToUse && 
        !sessionData && 
        !sessionCreationAttempted.current && 
        !createSessionMutation.isPending && 
        exercises.length > 0) {
      
      console.log("Creating new session with plan:", planToUse.name);
      sessionCreationAttempted.current = true; // Set ref immediately to prevent re-runs
      
      const newSessionData = {
        userId: user.id,
        planId: planToUse.id === "generated" ? null : planToUse.id, // Set to null for generated plans
        name: planToUse.name,
        startTime: new Date(),
        exercises: planToUse.exercises.map((planEx: any) => {
          // Check both system and custom exercises
          const exercise = exercises.find(ex => ex.id === planEx.exerciseId) ||
                          customExercises.find(ex => ex.id === planEx.exerciseId);
          
          // Get exerciseType - prefer from plan, then DB, then map from category
          let exerciseType = planEx.exerciseType || 'weights';
          if (!planEx.exerciseType && exercise) {
            if (exercise.exerciseType) {
              exerciseType = exercise.exerciseType;
            } else if (exercise.category) {
              exerciseType = mapCategoryToExerciseType(exercise.category);
            }
          }
          
          // Check if sets is already a fully-formed array (from weekly planner)
          // vs a number indicating how many sets to create (from workout plans)
          let setsData;
          if (Array.isArray(planEx.sets) && planEx.sets.length > 0 && typeof planEx.sets[0] === 'object') {
            // Weekly planner: sets is already an array of set objects - ensure completed is false
            setsData = planEx.sets.map((set: any, i: number) => ({
              setNumber: set.setNumber || i + 1,
              reps: set.reps || 10,
              weight: set.weight || 0,
              duration: set.duration,
              distance: set.distance,
              completed: false,
            }));
          } else {
            // Workout plans: sets is a number - create set objects
            const numSets = typeof planEx.sets === 'number' ? planEx.sets : 3;
            setsData = Array.from({ length: numSets }, (_, i) => ({
              setNumber: i + 1,
              reps: planEx.reps || 10,
              weight: planEx.weight || 0,
              completed: false,
            }));
          }
          
          return {
            exerciseId: planEx.exerciseId,
            name: exercise?.name || planEx.name || "Unknown Exercise",
            exerciseType: exerciseType,
            sets: setsData,
          };
        }),
        isActive: true,
      };
      
      createSessionMutation.mutate(newSessionData);
      startWorkoutTimer();
    }
  }, [user?.id, isNewSession, planToUse, sessionData, createSessionMutation.isPending, exercises.length]);

  // Handle existing session loading - separate effect
  useEffect(() => {
    // Only run if user is authenticated
    if (!user?.id) return;
    
    console.log("Existing session effect:", { 
      existingSession: !!existingSession, 
      sessionData: !!sessionData, 
      isNewSession,
      sessionId,
      existingSessionId: existingSession?.id,
      existingSessionDataProp: !!existingSessionData
    });
    
    // Handle session passed as prop (from Active Workout tab)
    if (existingSessionData && !sessionData) {
      console.log("Loading session from props:", existingSessionData.id);
      setSessionData(existingSessionData);
      
      // Restore exercise position from localStorage or calculate from completion status
      const savedPosition = getExercisePosition(existingSessionData.id);
      if (savedPosition) {
        console.log("Restoring exercise position:", savedPosition);
        setCurrentExerciseIndex(savedPosition.exerciseIndex);
        setCurrentSetIndex(savedPosition.setIndex);
      } else {
        // Calculate position based on completion status
        const calculatedIndex = calculateCurrentExerciseIndex(existingSessionData.exercises);
        console.log("Calculated exercise index:", calculatedIndex);
        setCurrentExerciseIndex(calculatedIndex);
        
        // Find the next incomplete set in this exercise
        const targetExercise = existingSessionData.exercises[calculatedIndex];
        if (targetExercise) {
          const nextIncompleteSetIndex = targetExercise.sets.findIndex((set: any) => !set.completed);
          setCurrentSetIndex(nextIncompleteSetIndex !== -1 ? nextIncompleteSetIndex : 0);
        }
      }
      
      startWorkoutTimer();
      return;
    }
    
    // Handle session loaded from URL
    if (existingSession && !sessionData && !isNewSession) {
      console.log("Loading existing session:", existingSession.id);
      setSessionData(existingSession);
      
      // Restore exercise position from localStorage or calculate from completion status
      const savedPosition = getExercisePosition(existingSession.id);
      if (savedPosition) {
        console.log("Restoring exercise position:", savedPosition);
        setCurrentExerciseIndex(savedPosition.exerciseIndex);
        setCurrentSetIndex(savedPosition.setIndex);
      } else {
        // Calculate position based on completion status
        const calculatedIndex = calculateCurrentExerciseIndex(existingSession.exercises);
        console.log("Calculated exercise index:", calculatedIndex);
        setCurrentExerciseIndex(calculatedIndex);
        
        // Find the next incomplete set in this exercise
        const targetExercise = existingSession.exercises[calculatedIndex];
        if (targetExercise) {
          const nextIncompleteSetIndex = targetExercise.sets.findIndex((set: any) => !set.completed);
          setCurrentSetIndex(nextIncompleteSetIndex !== -1 ? nextIncompleteSetIndex : 0);
        }
      }
      
      startWorkoutTimer();
    }
  }, [user?.id, existingSession, sessionData, isNewSession, sessionId, existingSessionData]);
  
  // Effect to start timer when session data is loaded and workout is active
  useEffect(() => {
    if (sessionData?.isActive && !isWorkoutCompleted && !isTimerPaused) {
      startWorkoutTimer();
    } else if (!sessionData?.isActive || isWorkoutCompleted) {
      pauseWorkoutTimer();
    }
    
    return () => {
      if (timerInterval) clearInterval(timerInterval);
    };
  }, [sessionData?.isActive, isWorkoutCompleted, isTimerPaused]);
  
  // Initialize persistent timer when session starts
  useEffect(() => {
    if (sessionData?.startTime && !isWorkoutCompleted && sessionData.id) {
      const sessionStartTime = new Date(sessionData.startTime).getTime();
      let timerState = getTimerState(sessionData.id);
      
      if (!timerState) {
        // First time starting this session - create timer state
        timerState = {
          startTime: sessionStartTime,
          totalPausedTime: 0,
          isPaused: false,
          pauseStartTime: null,
          lastUpdated: Date.now()
        };
        saveTimerState(sessionData.id, sessionStartTime, 0, false);
      }
      
      // Calculate current timer value
      const now = Date.now();
      let currentPausedTime = timerState.totalPausedTime;
      
      // If we were paused when the app closed, add that pause time
      if (timerState.isPaused && timerState.pauseStartTime) {
        const additionalPauseTime = Math.floor((now - timerState.pauseStartTime) / 1000);
        currentPausedTime += additionalPauseTime;
        
        // Update timer state with the additional pause time
        saveTimerState(sessionData.id, timerState.startTime, currentPausedTime, true, timerState.pauseStartTime);
      }
      
      const totalElapsed = Math.floor((now - timerState.startTime) / 1000);
      const currentTimer = Math.max(0, totalElapsed - currentPausedTime);
      
      setWorkoutTimer(currentTimer);
      setIsTimerPaused(timerState.isPaused);
      
      // Start timer if not paused
      if (!timerState.isPaused) {
        startWorkoutTimer();
      }
    }
  }, [sessionData?.id, sessionData?.startTime, isWorkoutCompleted]);

  // NOW WE CAN DO CONDITIONAL RENDERING AFTER ALL HOOKS ARE DECLARED
  // Require authenticated user - no fallbacks
  if (!user?.id) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
        <div className="bg-muted/50 rounded-lg p-6 max-w-md">
          <h2 className="text-xl font-semibold mb-2">Please Log In</h2>
          <p className="text-muted-foreground mb-4">You need to be logged in to track workouts.</p>
          <Button onClick={() => setLocation('/login')} className="w-full">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  // useEffect hooks moved to hooks section above

  const currentExercise = sessionData?.exercises[currentExerciseIndex];
  const currentSet = currentExercise?.sets[currentSetIndex];

  const handleSetComplete = (setData: { reps?: number; weight?: number; duration?: number; distance?: number }) => {
    if (!sessionData || !currentExercise) return;

    const updatedExercises = [...sessionData.exercises];
    updatedExercises[currentExerciseIndex].sets[currentSetIndex] = {
      ...currentSet!,
      ...setData,
      completed: true,
    };

    const updatedSession = {
      ...sessionData,
      exercises: updatedExercises,
    };

    setSessionData(updatedSession);
    
    // Update in database
    updateSessionMutation.mutate({
      id: sessionData.id,
      updates: { exercises: updatedExercises },
    });

    // Move to next incomplete set in current exercise, or create a new one if this was the last set
    const nextIncompleteSetIndex = updatedExercises[currentExerciseIndex].sets.findIndex(
      (set, index) => index > currentSetIndex && !set.completed
    );
    
    if (nextIncompleteSetIndex !== -1) {
      setCurrentSetIndex(nextIncompleteSetIndex);
    } else {
      // If no more incomplete sets, automatically create a new set
      const newSetNumber = updatedExercises[currentExerciseIndex].sets.length + 1;
      const lastSet = updatedExercises[currentExerciseIndex].sets[updatedExercises[currentExerciseIndex].sets.length - 1];
      
      const newSet = {
        setNumber: newSetNumber,
        reps: lastSet?.reps || 10,
        weight: lastSet?.weight || 0,
        completed: false,
      };
      
      // Add the new set to the exercise
      updatedExercises[currentExerciseIndex].sets.push(newSet);
      
      // Update session data with the new set
      const updatedSessionWithNewSet = {
        ...sessionData,
        exercises: updatedExercises,
      };
      
      setSessionData(updatedSessionWithNewSet);
      
      // Move to the new set
      setCurrentSetIndex(newSetNumber - 1);
      
      // Update database with the new set
      updateSessionMutation.mutate({
        id: sessionData.id,
        updates: { exercises: updatedExercises },
      });
    }

    toast({
      title: "Set Completed!",
      description: (setData as any).duration 
        ? `${Math.floor((setData as any).duration / 60)}:${String((setData as any).duration % 60).padStart(2, '0')}` 
        : `${setData.weight || 0} lbs × ${setData.reps} reps`,
    });
  };

  const handleNextSet = () => {
    if (!currentExercise) return;
    
    if (currentSetIndex + 1 < currentExercise.sets.length) {
      setCurrentSetIndex(currentSetIndex + 1);
    } else {
      // Move to next exercise
      handleNextExercise();
    }
  };

  const handleNextExercise = () => {
    if (!sessionData) return;
    
    // Mark current exercise as completed
    markExerciseCompleted(currentExerciseIndex);
    
    if (currentExerciseIndex + 1 < sessionData.exercises.length) {
      const newExerciseIndex = currentExerciseIndex + 1;
      setCurrentExerciseIndex(newExerciseIndex);
      setCurrentSetIndex(0);
      
      // Save exercise position
      if (sessionData?.id) {
        saveExercisePosition(sessionData.id, newExerciseIndex, 0);
      }
    } else {
      // Stay on current exercise - don't auto-complete workout
      toast({
        title: "All exercises completed!",
        description: "You can add more sets or end the workout",
      });
    }
  };

  const handlePreviousExercise = () => {
    if (currentExerciseIndex > 0) {
      const newExerciseIndex = currentExerciseIndex - 1;
      setCurrentExerciseIndex(newExerciseIndex);
      
      // Find the next incomplete set in the previous exercise, or go to set 0 if all are complete
      const previousExercise = sessionData?.exercises[newExerciseIndex];
      if (previousExercise) {
        const nextIncompleteSetIndex = previousExercise.sets.findIndex(set => !set.completed);
        const newSetIndex = nextIncompleteSetIndex !== -1 ? nextIncompleteSetIndex : previousExercise.sets.length - 1;
        setCurrentSetIndex(newSetIndex);
        
        // Save exercise position
        if (sessionData?.id) {
          saveExercisePosition(sessionData.id, newExerciseIndex, newSetIndex);
        }
      } else {
        setCurrentSetIndex(0);
      }
    }
  };


  const toggleExerciseExpanded = (exerciseIndex: number) => {
    const newExpanded = new Set(expandedExercises);
    if (newExpanded.has(exerciseIndex)) {
      newExpanded.delete(exerciseIndex);
    } else {
      newExpanded.add(exerciseIndex);
    }
    setExpandedExercises(newExpanded);
  };

  const handleFinishWorkoutClick = () => {
    setShowFinishConfirm(true);
  };

  const confirmFinishWorkout = async () => {
    if (!sessionData || isFinishing) return;

    setIsFinishing(true);
    
    const endTime = new Date();
    const totalDuration = Math.floor((endTime.getTime() - new Date(sessionData.startTime).getTime()) / 1000);

    // Calculate derived fields
    const durationMins = totalDuration / 60;
    const endTimeEt = new Date(endTime.getTime() - (5 * 60 * 60 * 1000)); // Convert to ET (UTC-5)

    // Stop the timer when workout is being completed
    pauseWorkoutTimer();

    // Wait for any pending set completion saves to finish before completing workout
    if (updateSessionMutation.isPending) {
      console.log("Waiting for pending set saves to complete...");
      await new Promise(resolve => {
        const checkPending = () => {
          if (!updateSessionMutation.isPending) {
            resolve(undefined);
          } else {
            setTimeout(checkPending, 100);
          }
        };
        checkPending();
      });
    }

    // Filter out incomplete sets before saving
    const exercisesWithCompletedSetsOnly = sessionData.exercises.map(exercise => ({
      ...exercise,
      sets: exercise.sets.filter(set => set.completed)
    }));

    try {
      // Auto-save: Use mutateAsync to wait for successful save before showing completion
      await updateSessionMutation.mutateAsync({
        id: sessionData.id,
        updates: {
          endTime,
          endTimeEt,
          totalDuration,
          durationMins,
          isActive: false,
          exercises: exercisesWithCompletedSetsOnly, // Only save completed sets
        },
      });

      // Only mark as completed after successful save
      setIsWorkoutCompleted(true);
      setIsFinishing(false);
      setShowFinishConfirm(false);

      // Clear persistent timer state when workout is completed
      clearTimerState(sessionData.id);
      clearExercisePosition(sessionData.id);

      // Invalidate queries to refresh data after successful save
      queryClient.invalidateQueries({ queryKey: ["/api/workout-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/personal-records"] });
      queryClient.invalidateQueries({ queryKey: ["/api/posts/feed"] });

      toast({
        title: "Workout Saved!",
        description: `Great job! You completed ${sessionData.name}`,
      });
    } catch (error) {
      // If save fails, resume timer so user can retry
      setIsFinishing(false);
      resumeWorkoutTimer();
      
      toast({
        title: "Save Failed",
        description: "Failed to save workout. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleCloseCompletionModal = () => {
    // Navigate to history page to see the saved workout
    setLocation("/history");
  };

  const handleAddExercise = (exerciseIdOrObject: string | any) => {
    if (!sessionData) return;

    let exercise;
    
    // Handle both exercise ID (string) and exercise object
    if (typeof exerciseIdOrObject === 'string') {
      // Find the exercise details in available exercises
      exercise = availableExercises.find(ex => ex.id === exerciseIdOrObject);
      if (!exercise) {
        toast({
          title: "Error", 
          description: "Could not find exercise details",
          variant: "destructive",
        });
        return;
      }
    } else {
      // Use the provided exercise object directly (for newly created exercises)
      exercise = exerciseIdOrObject;
    }

    console.log("Adding exercise to workout:", exercise);
    console.log("Exercise has category:", exercise.category, "and exerciseType:", exercise.exerciseType);

    // Determine exercise type - handle both exerciseType and category fields
    // Custom exercises use 'category' field: "weightlifting", "cardio", "functional", "stretch-recovery"
    // Need to map to exerciseType: "weights", "cardio", "stretch"
    let exerciseType = exercise.exerciseType;
    if (!exerciseType && exercise.category) {
      // Map category to exerciseType
      console.log("Mapping category", exercise.category, "to exerciseType");
      if (exercise.category === 'weightlifting' || exercise.category === 'functional') {
        exerciseType = 'weights';
      } else if (exercise.category === 'cardio') {
        exerciseType = 'cardio';
      } else if (exercise.category === 'stretch-recovery') {
        exerciseType = 'stretch';
      } else {
        exerciseType = 'weights'; // default fallback
      }
      console.log("Mapped to exerciseType:", exerciseType);
    } else if (!exerciseType) {
      exerciseType = 'weights'; // default fallback
    }
    
    console.log("Final exerciseType for sets:", exerciseType);

    // Create default sets for the new exercise based on exercise type
    const defaultSets = Array.from({ length: 3 }, (_, index) => ({
      setNumber: index + 1,
      reps: exerciseType === 'cardio' ? undefined : 10,
      weight: exerciseType === 'weights' ? 0 : undefined,
      duration: exerciseType === 'cardio' || exerciseType === 'stretch' ? 300 : undefined, // 5 minutes default
      distance: exerciseType === 'cardio' ? 1.0 : undefined, // 1 mile default for cardio
      completed: false,
    }));

    // Add the exercise to the session
    const newExercise = {
      exerciseId: exercise.id,
      name: exercise.name,
      exerciseType: exerciseType,
      sets: defaultSets,
    };

    // Update session data
    setSessionData(prev => {
      if (!prev) return null;
      return {
        ...prev,
        exercises: [...prev.exercises, newExercise],
      };
    });

    // Close the modal and show success message
    setShowAddExerciseModal(false);
    toast({
      title: "Exercise Added!",
      description: `"${exercise.name}" has been added to your workout`,
    });
  };

  const handleDeleteCurrentExercise = () => {
    if (!sessionData || !currentExercise) return;

    // Don't allow deletion if it's the only exercise
    if (sessionData.exercises.length === 1) {
      toast({
        title: "Cannot Delete Exercise",
        description: "You must have at least one exercise in your workout",
        variant: "destructive",
      });
      return;
    }

    // Remove the current exercise from the session
    setSessionData(prev => {
      if (!prev) return null;
      const newExercises = prev.exercises.filter((_, index) => index !== currentExerciseIndex);
      
      // Adjust current exercise index if needed
      const newCurrentIndex = currentExerciseIndex >= newExercises.length 
        ? newExercises.length - 1 
        : currentExerciseIndex;

      return {
        ...prev,
        exercises: newExercises,
      };
    });

    // Adjust current exercise index
    if (currentExerciseIndex >= sessionData.exercises.length - 1) {
      setCurrentExerciseIndex(Math.max(0, currentExerciseIndex - 1));
    }
    setCurrentSetIndex(0);

    // Close dialog and show success message
    setShowDeleteConfirm(false);
    toast({
      title: "Exercise Removed",
      description: `"${currentExercise.name}" has been removed from your workout`,
    });
  };

  const handleCancelWorkout = () => {
    if (window.confirm("Are you sure you want to cancel this workout? This will not save your progress.")) {
      // Cancel workout without saving - delete the session
      if (sessionData?.id) {
        fetch(`/api/workout-sessions/${sessionData.id}`, {
          method: 'DELETE',
        }).then(() => {
          toast({
            title: "Workout Cancelled",
            description: "Your workout has been cancelled and not saved",
          });
          setLocation("/");
        });
      } else {
        setLocation("/");
      }
    }
  };

  // Mark exercise as completed when user moves to next exercise
  const markExerciseCompleted = (exerciseIndex: number) => {
    setCompletedExercises(prev => new Set([...Array.from(prev), exerciseIndex]));
  };

  // Navigate to specific exercise
  const navigateToExercise = (exerciseIndex: number) => {
    setCurrentExerciseIndex(exerciseIndex);
    
    // Find the next incomplete set in the target exercise, or go to the last set if all are complete
    const targetExercise = sessionData?.exercises[exerciseIndex];
    if (targetExercise) {
      const nextIncompleteSetIndex = targetExercise.sets.findIndex(set => !set.completed);
      setCurrentSetIndex(nextIncompleteSetIndex !== -1 ? nextIncompleteSetIndex : targetExercise.sets.length - 1);
    } else {
      setCurrentSetIndex(0);
    }
  };

  const formatWorkoutTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  if (!sessionData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg text-muted-foreground">Loading workout...</div>
          {sessionError && (
            <div className="text-sm text-red-500 mt-2">
              Error: {sessionError.message || "Failed to load session"}
            </div>
          )}
          {planLoading && <div className="text-sm text-muted-foreground mt-2">Loading workout plan...</div>}
          {sessionLoading && <div className="text-sm text-muted-foreground mt-2">Fetching session data...</div>}
          {createSessionMutation.isPending && <div className="text-sm text-muted-foreground mt-2">Creating session...</div>}
          {createSessionMutation.error && (
            <div className="text-sm text-red-500 mt-2">
              Creation error: {createSessionMutation.error.message}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Post-workout completion screen
  if (isWorkoutCompleted) {
    const formatDuration = (seconds: number) => {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      if (hours > 0) {
        return `${hours}h ${minutes}m`;
      }
      return `${minutes}m`;
    };

    const totalSetsCompleted = sessionData.exercises.reduce((total, exercise) => 
      total + exercise.sets.filter(set => set.completed).length, 0
    );

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-card card-shadow">
          <CardContent className="p-6 text-center">
            <div className="mb-6">
              <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center mb-4">
                <Check className="w-8 h-8 text-green-600" />
              </div>
              <h1 className="text-2xl font-bold text-foreground mb-2">Workout Complete!</h1>
              <p className="text-muted-foreground">Great job finishing your workout</p>
            </div>

            <div className="space-y-4 mb-6">
              <div className="bg-muted/50 rounded-lg p-4">
                <h3 className="font-semibold text-foreground mb-3">{sessionData.name}</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-muted-foreground">Duration</div>
                    <div className="font-medium">{formatDuration(workoutTimer)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Exercises</div>
                    <div className="font-medium">{sessionData.exercises.length}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Sets Completed</div>
                    <div className="font-medium">{totalSetsCompleted}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Total Time</div>
                    <div className="font-medium">{formatWorkoutTime(workoutTimer)}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Button
                onClick={handleCloseCompletionModal}
                className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90"
                data-testid="button-close-workout"
              >
                Close
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Session Header */}
      <header className="bg-card px-4 py-4 relative flex items-center justify-center card-shadow">
        <div className="text-center">
          <div className="text-2xl font-bold text-foreground">
            {formatWorkoutTime(workoutTimer)}
          </div>
          <div className="text-sm text-muted-foreground">
            Exercise {currentExerciseIndex + 1} of {sessionData.exercises.length}
          </div>
        </div>
        <div className="absolute right-4 flex items-center space-x-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleCancelWorkout}
            className="rounded-full bg-destructive hover:bg-destructive/80"
          >
            <X className="w-6 h-6" />
          </Button>
        </div>
      </header>

      {/* Exercise Navigation */}
      <div className="bg-card border-b border-border px-4 py-3">
        <div className="flex items-center justify-center space-x-1 overflow-x-auto pb-2">
          {sessionData.exercises.map((exercise, index) => {
            const isCompleted = completedExercises.has(index);
            const isCurrent = index === currentExerciseIndex;
            
            return (
              <button
                key={index}
                onClick={() => navigateToExercise(index)}
                className={`flex-shrink-0 w-8 h-8 rounded-full border-2 flex items-center justify-center transition-all ${
                  isCurrent
                    ? 'border-primary bg-primary text-primary-foreground'
                    : isCompleted
                    ? 'border-green-500 bg-green-500 text-white'
                    : 'border-muted-foreground bg-background text-muted-foreground hover:border-primary'
                }`}
                title={`${exercise.name} - ${isCompleted ? 'Completed' : isCurrent ? 'Current' : 'Not started'}`}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <span className="text-xs font-medium">{index + 1}</span>
                )}
              </button>
            );
          })}
          
          {/* Add Exercise Button */}
          <button
            onClick={() => setShowAddExerciseModal(true)}
            className="flex-shrink-0 w-8 h-8 rounded-full border-2 border-dashed border-primary bg-background text-primary hover:bg-primary hover:text-primary-foreground transition-all flex items-center justify-center"
            title="Add exercise to workout"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div className="text-xs text-muted-foreground mt-1 text-center">
          Tap any exercise to jump to it
        </div>
      </div>

      {/* Exercise Content */}
      <main className="flex-1 overflow-y-auto px-4 py-6 space-y-6 pb-24">
        {/* Previous Completed Exercises */}
        {sessionData.exercises.slice(0, currentExerciseIndex).map((exercise, exerciseIndex) => {
          const completedSets = exercise.sets.filter(set => set.completed);
          if (completedSets.length === 0) return null;
          
          return (
            <Card key={exerciseIndex} className="bg-muted/50 border-muted">
              <Collapsible 
                open={expandedExercises.has(exerciseIndex)}
                onOpenChange={() => toggleExerciseExpanded(exerciseIndex)}
              >
                <CollapsibleTrigger asChild>
                  <CardContent className="p-4 cursor-pointer hover:bg-muted/70 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-medium text-foreground">{exercise.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {completedSets.length} sets completed
                        </p>
                      </div>
                      {expandedExercises.has(exerciseIndex) ? 
                        <ChevronUp className="w-4 h-4 text-muted-foreground" /> : 
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      }
                    </div>
                  </CardContent>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="px-4 pb-4 space-y-2">
                    {completedSets.map((set, setIndex) => (
                      <div key={setIndex} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Set {set.setNumber}</span>
                        <span className="text-foreground">
                          {exercise.exerciseType === 'cardio' && set.duration 
                            ? `${Math.floor(set.duration / 60)}:${String(set.duration % 60).padStart(2, '0')}`
                            : (set.weight || 0) > 0 
                              ? `${set.weight || 0} lbs × ${set.reps}` 
                              : `${set.reps} reps`
                          }
                        </span>
                      </div>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          );
        })}

        {/* Current Exercise */}
        {currentExercise && (
          <Card className="bg-card border-primary/20">
            <CardContent className="p-4">
              <div className="mb-4 flex items-start justify-between">
                <div className="flex-1">
                  <h2 className="text-xl font-bold text-foreground mb-2">{currentExercise.name}</h2>
                  <p className="text-sm text-muted-foreground">Current Exercise</p>
                </div>
                <div className="flex items-center space-x-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => currentExercise.exerciseId && toggleFavoriteExercise(currentExercise.exerciseId)}
                    data-testid="button-favorite-current-exercise"
                    className="flex-shrink-0"
                  >
                    <Star 
                      className={`w-5 h-5 ${currentExercise.exerciseId && favoriteExercises.has(currentExercise.exerciseId) ? 'fill-yellow-400 text-yellow-400' : ''}`} 
                    />
                  </Button>
                <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 ml-2 flex-shrink-0"
                    >
                      <Trash2 className="w-5 h-5" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Remove Exercise</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to remove "{currentExercise.name}" from your workout? 
                        This action cannot be undone and any completed sets will be lost.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDeleteCurrentExercise}
                        className="bg-red-500 hover:bg-red-600 text-white"
                      >
                        Remove Exercise
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                </div>
              </div>
              
              <SetTracker
                exerciseName={currentExercise.name}
                sets={currentExercise.sets}
                currentSetIndex={currentSetIndex}
                exerciseType={currentExercise.exerciseType || 'weights'}
                workoutSessionId={sessionId}
                onSetComplete={handleSetComplete}
                onSetUpdate={(index, data) => {
                  // Handle set updates if needed
                }}
              />
              
            </CardContent>
          </Card>
        )}

        {/* Exercise Navigation */}
        <div className="flex justify-between">
          <Button
            variant="outline"
            onClick={handlePreviousExercise}
            disabled={currentExerciseIndex === 0}
            className="bg-muted text-foreground"
          >
            <SkipBack className="w-4 h-4 mr-2" />
            Previous
          </Button>
          <Button
            onClick={currentExerciseIndex + 1 < sessionData.exercises.length ? handleNextExercise : handleFinishWorkoutClick}
            className="bg-secondary text-secondary-foreground hover:bg-secondary/90"
          >
            <SkipForward className="w-4 h-4 mr-2" />
            {currentExerciseIndex + 1 < sessionData.exercises.length ? "Next Exercise" : "Finish Workout"}
          </Button>
        </div>
      </main>

      {/* Add Exercise Modal */}
      {showAddExerciseModal && (
        <AddExerciseModal
          open={showAddExerciseModal}
          onClose={() => setShowAddExerciseModal(false)}
          onAddExercise={handleAddExercise}
          availableExercises={availableExercises}
          userId={user?.id || ""}
        />
      )}

      {/* Finish Workout Confirmation Dialog */}
      <AlertDialog open={showFinishConfirm} onOpenChange={(open) => !isFinishing && setShowFinishConfirm(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finish Workout?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to finish your workout? This will end your current session and save your progress.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isFinishing}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmFinishWorkout();
              }}
              disabled={isFinishing}
              className="bg-purple-500 hover:bg-purple-600 text-white disabled:opacity-50"
              data-testid="confirm-finish-workout"
            >
              {isFinishing ? "Saving..." : "Finish Workout"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <BottomNav currentPage="active-workout" />
    </div>
  );
}

// Default export for routing - no props required
export default function WorkoutSessionPageRoute() {
  return <WorkoutSessionPage />;
}

// Named export for use with props from ActiveWorkout
export { WorkoutSessionPage };
