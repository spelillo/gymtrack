import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { ChevronDown, ChevronUp, Clock, Calendar, Dumbbell, Repeat, Star, Filter, Search, X, Trophy, Medal, Share, Zap, Hash, Plus, Users, MapPin, Route, Trash2, Pencil, Check } from "lucide-react";
import { useState } from "react";
import BottomNav from "@/components/bottom-nav";
import { GpsMap } from "@/components/gps-map";

import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { WorkoutSession } from "@shared/schema";

type DateRange = 'all' | 'today' | 'week' | 'month' | 'year';
type ExerciseType = 'all' | 'weightlifting' | 'cardio' | 'functional';

// Utility function to format large numbers compactly
function formatCompactNumber(num: number): string {
  if (num >= 1000000) { // 7 digits or more
    return (num / 1000000).toFixed(2).replace(/\.?0+$/, '') + 'M';
  } else if (num >= 1000) {
    return (num / 1000).toFixed(1).replace(/\.?0+$/, '') + 'K';
  }
  return Math.round(num).toLocaleString();
}

// Function to generate workout name from exercise muscle groups
function generateWorkoutNameFromExercises(
  session: WorkoutSession, 
  exercisesData: any[]
): string {
  if (!session.exercises || session.exercises.length === 0) {
    return session.name;
  }
  
  // Collect all muscle groups from exercises - filter out null entries first
  const muscleGroupsSet = new Set<string>();
  const safeExercises = session.exercises.filter(ex => ex !== null && ex !== undefined);
  
  safeExercises.forEach((exercise: any) => {
    if (!exercise) return;
    // Find the exercise in the exercises data
    const exerciseInfo = exercisesData.find(ex => 
      ex && (ex.id === exercise.exerciseId || 
      ex.name?.toLowerCase() === exercise.name?.toLowerCase())
    );
    
    if (exerciseInfo?.muscleGroups && Array.isArray(exerciseInfo.muscleGroups)) {
      exerciseInfo.muscleGroups.forEach((mg: string) => {
        // Normalize muscle group names
        const normalized = mg.toLowerCase().replace(/_/g, ' ');
        muscleGroupsSet.add(normalized);
      });
    }
  });
  
  if (muscleGroupsSet.size === 0) {
    return session.name;
  }
  
  // Convert to array and capitalize each
  const muscleGroups = Array.from(muscleGroupsSet).map(mg => 
    mg.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  );
  
  // Determine workout type from the base name
  let workoutType = '';
  const nameLower = session.name.toLowerCase();
  if (nameLower.includes('push')) workoutType = 'Push Day';
  else if (nameLower.includes('pull')) workoutType = 'Pull Day';
  else if (nameLower.includes('leg')) workoutType = 'Leg Day';
  else if (nameLower.includes('upper')) workoutType = 'Upper Body';
  else if (nameLower.includes('lower')) workoutType = 'Lower Body';
  else if (nameLower.includes('full')) workoutType = 'Full Body';
  else if (nameLower.includes('cardio')) workoutType = 'Cardio';
  else if (nameLower.includes('stretch')) workoutType = 'Stretching';
  else workoutType = session.name.split(' - ')[0] || 'Workout';
  
  // Format the muscle groups: "Chest, Triceps & Shoulders"
  if (muscleGroups.length === 1) {
    return `${workoutType} - ${muscleGroups[0]}`;
  } else if (muscleGroups.length === 2) {
    return `${workoutType} - ${muscleGroups[0]} & ${muscleGroups[1]}`;
  } else {
    const last = muscleGroups.pop();
    return `${workoutType} - ${muscleGroups.join(', ')} & ${last}`;
  }
}

export default function History() {
  // ALL HOOKS MUST BE DECLARED FIRST - NO EXCEPTIONS!
  const { user, isSessionChecked } = useAuth();
  const [, setLocation] = useLocation();
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Filter states
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [exerciseType, setExerciseType] = useState<ExerciseType>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  
  const [favoriteSessions, setFavoriteSessions] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('favoriteSessions');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });

  // Share modal state
  const [showShareModal, setShowShareModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<{ exercise: string; maxWeight: number; date: string; sessionName: string } | null>(null);
  const [postContent, setPostContent] = useState('');
  
  // Delete confirmation state
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);
  
  // Edit workout name state
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  // ALL QUERIES AND MUTATIONS MUST BE DECLARED BEFORE CONDITIONAL LOGIC
  const { data: sessions = [] } = useQuery<WorkoutSession[]>({
    queryKey: ["/api/workout-sessions", user?.id],
    queryFn: async () => {
      const response = await fetch(`/api/workout-sessions?userId=${user?.id}`);
      if (!response.ok) throw new Error("Failed to fetch sessions");
      return response.json();
    },
    enabled: !!user?.id,
  });
  
  // Fetch exercises to get muscle group data for workout naming
  const { data: exercisesData = [] } = useQuery({
    queryKey: ["/api/exercises"],
    queryFn: async () => {
      const response = await fetch("/api/exercises");
      if (!response.ok) throw new Error("Failed to fetch exercises");
      return response.json();
    },
  });

  // Fetch personal records - MUST BE DECLARED BEFORE CONDITIONAL LOGIC
  const { data: personalRecordsData = [] } = useQuery({
    queryKey: ["/api/personal-records", user?.id],
    queryFn: async () => {
      const response = await fetch(`/api/personal-records/${user?.id}`);
      if (!response.ok) throw new Error("Failed to fetch personal records");
      return response.json();
    },
    enabled: !!user?.id,
  });

  // Delete workout session mutation - MUST BE DECLARED BEFORE CONDITIONAL LOGIC
  const deleteWorkoutSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await apiRequest("DELETE", `/api/workout-sessions/${sessionId}`);
      if (!response.ok) {
        throw new Error('Failed to delete workout session');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Workout Deleted",
        description: "The workout session has been successfully deleted.",
      });
      // Invalidate and refetch sessions
      queryClient.invalidateQueries({ queryKey: ["/api/workout-sessions", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/personal-records"] });
      setSessionToDelete(null);
    },
    onError: (error) => {
      toast({
        title: "Delete Failed",
        description: "Could not delete the workout session. Please try again.",
        variant: "destructive",
      });
      console.error("Delete workout session error:", error);
      setSessionToDelete(null);
    },
  });

  // Update workout session name mutation
  const updateSessionNameMutation = useMutation({
    mutationFn: async ({ sessionId, name }: { sessionId: string; name: string }) => {
      const response = await apiRequest("PATCH", `/api/workout-sessions/${sessionId}`, { name });
      if (!response.ok) {
        throw new Error('Failed to update workout name');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Workout Renamed",
        description: "The workout name has been updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/workout-sessions", user?.id] });
      setEditingSessionId(null);
      setEditingName('');
    },
    onError: (error) => {
      toast({
        title: "Rename Failed",
        description: "Could not update the workout name. Please try again.",
        variant: "destructive",
      });
      console.error("Update workout name error:", error);
    },
  });

  // Helper functions for editing workout names
  const handleStartEdit = (sessionId: string, currentName: string) => {
    setEditingSessionId(sessionId);
    setEditingName(currentName);
  };

  const handleSaveEdit = (sessionId: string) => {
    if (editingName.trim() && editingName.trim() !== '') {
      updateSessionNameMutation.mutate({ sessionId, name: editingName.trim() });
    } else {
      setEditingSessionId(null);
      setEditingName('');
    }
  };

  const handleCancelEdit = () => {
    setEditingSessionId(null);
    setEditingName('');
  };

  // NOW we can do conditional rendering after all hooks are declared
  // Show loading state while checking session
  if (!isSessionChecked) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }
  
  if (!user?.id) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
        <div className="bg-muted/50 rounded-lg p-6 max-w-md">
          <h2 className="text-xl font-semibold mb-2">Please Log In</h2>
          <p className="text-muted-foreground mb-4">You need to be logged in to view your workout history.</p>
          <Button onClick={() => setLocation('/login')} className="w-full">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  const currentUser = {
    id: user.id,
    username: user.username, 
    streak: user.streak || 0,
    createdAt: user.createdAt || new Date().toISOString()
  };

  // Share modal functions
  const handleOpenShareModal = (record: { exercise: string; maxWeight: number; date: string; sessionName: string }) => {
    setSelectedRecord(record);
    setPostContent(`Check out my PR: ${record.exercise} ${record.maxWeight} lbs! 💪`);
    setShowShareModal(true);
  };

  const handleCloseShareModal = () => {
    setShowShareModal(false);
    setSelectedRecord(null);
    setPostContent('');
  };

  const handleDeleteWorkout = (sessionId: string) => {
    deleteWorkoutSessionMutation.mutate(sessionId);
  };

  // Workout post modal functions - DISABLED for initial launch
  // const handleOpenWorkoutPostModal = (session: WorkoutSession) => {
  //   setSelectedWorkoutSession(session);
  //   
  //   // Calculate session stats
  //   let totalSets = 0;
  //   let totalReps = 0;
  //   let totalWeight = 0;
  //   
  //   session.exercises?.forEach(exercise => {
  //     totalSets += exercise.sets?.length || 0;
  //     exercise.sets?.forEach(set => {
  //       totalReps += set.reps || 0;
  //       totalWeight += (set.weight || 0) * (set.reps || 0);
  //     });
  //   });

  //   setWorkoutPostContent(`Just finished an amazing workout! 💪\n\n🏋️ ${session.name}\n⏱️ Duration: ${Math.round((new Date(session.endTime || session.startTime).getTime() - new Date(session.startTime).getTime()) / (1000 * 60))} minutes\n💪 ${totalSets} sets • ${totalReps} reps • ${Math.round(totalWeight).toLocaleString()} lbs volume`);
  //   setWorkoutPostTags([]);
  //   setShowWorkoutPostModal(true);
  // };

  // const handleCloseWorkoutPostModal = () => {
  //   setShowWorkoutPostModal(false);
  //   setSelectedWorkoutSession(null);
  //   setWorkoutPostContent('');
  //   setWorkoutPostTags([]);
  // };

  // Share personal record mutation - DISABLED for initial launch
  // const sharePersonalRecordMutation = useMutation({
  //   mutationFn: async (record: { exercise: string; maxWeight: number; date: string; sessionName: string }) => {
  //     return apiRequest('/api/posts', {
  //       userId: testUser.id,
  //       content: postContent,
  //       type: 'personal_record',
  //       metadata: {
  //         exercise: record.exercise,
  //         weight: record.maxWeight,
  //         sessionName: record.sessionName,
  //         date: record.date
  //       }
  //     });
  //   },
  //   onSuccess: () => {
  //     toast({
  //       title: "Personal Record Shared!",
  //       description: "Your PR has been posted to your feed.",
  //     });
  //     queryClient.invalidateQueries({ queryKey: ['/api/posts'] });
  //     handleCloseShareModal();
  //   },
  //   onError: () => {
  //     toast({
  //       title: "Share Failed",
  //       description: "Could not share your personal record. Please try again.",
  //       variant: "destructive",
  //     });
  //   }
  // });

  // Post workout session mutation - DISABLED for initial launch
  // const postWorkoutMutation = useMutation({
  //   mutationFn: async () => {
  //     if (!selectedWorkoutSession) throw new Error('No workout session selected');
  //     
  //     return apiRequest('/api/posts', {
  //       userId: testUser.id,
  //       content: workoutPostContent,
  //       type: 'workout',
  //       tags: workoutPostTags,
  //       workoutSessionId: selectedWorkoutSession.id,
  //     });
  //   },
  //   onSuccess: () => {
  //     toast({
  //       title: "Workout Posted!",
  //       description: "Your workout has been shared to your feed.",
  //     });
  //     queryClient.invalidateQueries({ queryKey: ['/api/posts'] });
  //     handleCloseWorkoutPostModal();
  //   },
  //   onError: () => {
  //     toast({
  //       title: "Post Failed",
  //       description: "Could not post your workout. Please try again.",
  //       variant: "destructive",
  //     });
  //   }
  // });

  // Filter completed sessions
  const getFilteredSessions = () => {
    let filtered = sessions.filter(session => 
      !session.isActive && // Not currently active
      session.endTime && // Has an end time (was properly completed)
      session.totalDuration !== null && session.totalDuration !== undefined // Has duration data
    );
    
    // Date range filter
    if (dateRange !== 'all') {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      filtered = filtered.filter(session => {
        const sessionDate = new Date(session.startTime);
        
        switch (dateRange) {
          case 'today':
            return sessionDate >= today;
          case 'week':
            const weekStart = new Date(today);
            weekStart.setDate(today.getDate() - today.getDay());
            return sessionDate >= weekStart;
          case 'month':
            const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
            return sessionDate >= monthStart;
          case 'year':
            const yearStart = new Date(today.getFullYear(), 0, 1);
            return sessionDate >= yearStart;
          default:
            return true;
        }
      });
    }
    
    // Exercise type filter
    if (exerciseType !== 'all') {
      filtered = filtered.filter(session => {
        const exercises = (session.exercises || []).filter(ex => ex !== null && ex !== undefined).map(ex => ex.name?.toLowerCase() || '');
        
        switch (exerciseType) {
          case 'weightlifting':
            return exercises.some(name => 
              name.includes('squat') || name.includes('deadlift') || name.includes('bench') || 
              name.includes('pull') || name.includes('row') || name.includes('press') ||
              name.includes('curl') || name.includes('extension')
            );
          case 'cardio':
            return exercises.some(name => 
              name.includes('run') || name.includes('walk') || name.includes('jog') ||
              name.includes('bike') || name.includes('treadmill') || name.includes('cardio') || 
              name.includes('cycling')
            );
          case 'functional':
            return exercises.some(name => 
              name.includes('burpee') || name.includes('jump') || name.includes('plank') ||
              name.includes('mountain') || name.includes('pushup')
            );
          default:
            return true;
        }
      });
    }
    
    // Keyword search filter
    if (searchKeyword.trim()) {
      const keyword = searchKeyword.toLowerCase().trim();
      filtered = filtered.filter(session =>
        session.name.toLowerCase().includes(keyword) ||
        (session.exercises || []).filter(ex => ex !== null && ex !== undefined).some(exercise => 
          exercise.name?.toLowerCase().includes(keyword)
        )
      );
    }
    
    // Sort by most recent first (newest to oldest)
    return filtered.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  };

  const completedSessions = getFilteredSessions();

  const formatDuration = (totalDuration: number) => {
    // totalDuration is always in seconds - no need to check for milliseconds conversion
    const durationInSeconds = Math.floor(totalDuration);
    
    if (durationInSeconds < 60) {
      // For workouts under 1 minute, show seconds
      return `${durationInSeconds}s`;
    }
    
    const hours = Math.floor(durationInSeconds / 3600);
    const minutes = Math.floor((durationInSeconds % 3600) / 60);
    const seconds = durationInSeconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (seconds > 0 && minutes < 10) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${minutes}m`;
    }
  };

  const formatDate = (date: Date | string) => {
    const dateObj = new Date(date);
    return dateObj.toLocaleDateString();
  };

  const formatTime = (date: Date | string) => {
    const dateObj = new Date(date);
    return dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDistanceInMiles = (meters: number): string => {
    const miles = meters * 0.000621371;
    if (miles < 0.1) {
      return `${Math.round(meters)} ft`;
    }
    return `${miles.toFixed(2)} mi`;
  };

  const formatSpeedInMph = (metersPerSecond: number): string => {
    const mph = metersPerSecond * 2.237;
    return `${mph.toFixed(1)} mph`;
  };

  const totalWorkouts = completedSessions.length;
  const totalTime = completedSessions.reduce((acc, session) => acc + (session.totalDuration || 0), 0);
  const totalVolume = completedSessions.reduce((acc, session) => {
    if (!session.exercises || !Array.isArray(session.exercises)) return acc;
    const sessionVolume = session.exercises.reduce((exerciseAcc, exercise) => {
      // Only calculate volume for exercises with sets (weights/functional)
      if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) {
        return exerciseAcc;
      }
      return exerciseAcc + exercise.sets.filter(set => set.completed).reduce((setAcc, set) => 
        setAcc + ((set.weight || 0) * (set.reps || 0)), 0
      );
    }, 0);
    return acc + sessionVolume;
  }, 0);

  const handleRepeatWorkout = (session: WorkoutSession) => {
    // Create a temporary workout plan from the session data
    const tempPlan = {
      id: `repeat-${session.id}`,
      name: session.name,
      description: `Repeat of ${session.name}`,
      category: "weightlifting",
      exercises: (session.exercises || []).filter(ex => ex !== null && ex !== undefined).map(ex => ({
        exerciseId: ex.exerciseId,
        name: ex.name,
        sets: ex.sets?.length || 1,
        reps: ex.sets?.[0]?.reps || 10,
        weight: ex.sets?.[0]?.weight || 0
      })),
      estimatedDuration: Math.ceil((session.totalDuration || 3600) / 60),
      difficulty: "intermediate"
    };
    
    // Store in sessionStorage for the preview page
    sessionStorage.setItem('tempWorkoutPlan', JSON.stringify(tempPlan));
    setLocation(`/workout/preview?planId=${tempPlan.id}`);
  };

  const toggleSessionExpanded = (sessionId: string) => {
    const newExpanded = new Set(expandedSessions);
    if (newExpanded.has(sessionId)) {
      newExpanded.delete(sessionId);
    } else {
      newExpanded.add(sessionId);
    }
    setExpandedSessions(newExpanded);
  };

  const toggleFavorite = (sessionId: string) => {
    const newFavorites = new Set(favoriteSessions);
    if (newFavorites.has(sessionId)) {
      newFavorites.delete(sessionId);
    } else {
      newFavorites.add(sessionId);
    }
    setFavoriteSessions(newFavorites);
    localStorage.setItem('favoriteSessions', JSON.stringify(Array.from(newFavorites)));
  };

  const clearFilters = () => {
    setDateRange('all');
    setExerciseType('all');
    setSearchKeyword('');
  };

  const hasActiveFilters = dateRange !== 'all' || exerciseType !== 'all' || searchKeyword.trim() !== '';

  const getSessionStats = (session: WorkoutSession) => {
    // Safe access to exercises array - filter out null/undefined entries
    const rawExercises = session.exercises || [];
    const safeExercises = Array.isArray(rawExercises) 
      ? rawExercises.filter((ex): ex is NonNullable<typeof ex> => ex !== null && ex !== undefined)
      : [];
    
    // Categorize exercises by type
    const exerciseTypes = safeExercises.map(ex => (ex as any)?.exerciseType || 'weights');
    const weightExercises = safeExercises.filter(ex => ex && (ex as any)?.exerciseType === 'weights');
    const cardioExercises = safeExercises.filter(ex => ex && (ex as any)?.exerciseType === 'cardio');
    const stretchExercises = safeExercises.filter(ex => ex && (ex as any)?.exerciseType === 'stretch');
    
    // Determine predominant exercise type
    const cardioCount = cardioExercises.length;
    const weightsCount = weightExercises.length;
    const stretchCount = stretchExercises.length;
    
    let predominantType: 'weights' | 'cardio' | 'stretch' = 'weights';
    if (cardioCount > weightsCount && cardioCount > stretchCount) {
      predominantType = 'cardio';
    } else if (stretchCount > weightsCount && stretchCount > cardioCount) {
      predominantType = 'stretch';
    }
    
    // Calculate stats based on predominant type
    if (predominantType === 'cardio') {
      const totalDuration = safeExercises.reduce((acc, exercise) => {
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return acc;
        return acc + exercise.sets.filter(set => set.completed).reduce((setAcc, set) => setAcc + (set.duration || 0), 0);
      }, 0);
      const totalDistance = safeExercises.reduce((acc, exercise) => {
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return acc;
        return acc + exercise.sets.filter(set => set.completed).reduce((setAcc, set) => setAcc + (set.distance || 0), 0);
      }, 0);
      const completedExercises = safeExercises.filter(ex => 
        ex && ex.sets && Array.isArray(ex.sets) && ex.sets.some(set => set.completed)
      ).length;
      
      return { 
        totalDuration, 
        totalDistance, 
        completedExercises,
        type: 'cardio' 
      };
    } else if (predominantType === 'stretch') {
      const totalDuration = safeExercises.reduce((acc, exercise) => {
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return acc;
        return acc + exercise.sets.filter(set => set.completed).reduce((setAcc, set) => setAcc + (set.duration || 0), 0);
      }, 0);
      const totalReps = safeExercises.reduce((acc, exercise) => {
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return acc;
        return acc + exercise.sets.filter(set => set.completed).reduce((setAcc, set) => setAcc + (set.reps || 0), 0);
      }, 0);
      const completedExercises = safeExercises.filter(ex => 
        ex && ex.sets && Array.isArray(ex.sets) && ex.sets.some(set => set.completed)
      ).length;
      
      return { 
        totalDuration, 
        totalReps, 
        completedExercises,
        type: 'stretch' 
      };
    } else {
      // Default to weights stats
      const exercises = session.exercises || [];
      const totalSets = exercises.reduce((acc, exercise) => {
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return acc;
        return acc + exercise.sets.filter(set => set.completed).length;
      }, 0);
      const totalReps = exercises.reduce((acc, exercise) => {
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return acc;
        return acc + exercise.sets.filter(set => set.completed).reduce((setAcc, set) => setAcc + (set.reps || 0), 0);
      }, 0);
      const totalWeight = exercises.reduce((acc, exercise) => {
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return acc;
        return acc + exercise.sets.filter(set => set.completed).reduce((setAcc, set) => setAcc + ((set.weight || 0) * (set.reps || 0)), 0);
      }, 0);
      
      return { 
        totalSets, 
        totalReps, 
        totalWeight,
        type: 'weights' 
      };
    }
  };


  // Calculate personal records from completed sessions as fallback
  const getPersonalRecords = () => {
    const records: Record<string, { maxWeight: number; date: string; sessionName: string }> = {};
    
    completedSessions.forEach(session => {
      if (!session.exercises || !Array.isArray(session.exercises)) return;
      
      session.exercises.forEach(exercise => {
        // Skip null/undefined exercises and those without sets
        if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return;
        
        exercise.sets.forEach(set => {
          if (set && set.completed && set.weight && set.weight > 0) {
            const currentMax = records[exercise.name]?.maxWeight || 0;
            if (set.weight > currentMax) {
              records[exercise.name] = {
                maxWeight: set.weight,
                date: typeof session.startTime === 'string' ? session.startTime : session.startTime.toISOString(),
                sessionName: session.name
              };
            }
          }
        });
      });
    });
    
    return Object.entries(records)
      .map(([exercise, record]) => ({
        exercise,
        ...record
      }))
      .sort((a, b) => b.maxWeight - a.maxWeight); // Sort by heaviest weight first
  };

  // Use API data if available, otherwise calculate from sessions
  const personalRecords = personalRecordsData.length > 0 
    ? personalRecordsData.map((record: any) => ({
        exercise: record.exerciseName,
        maxWeight: record.weight,
        date: record.achievedAt,
        sessionName: record.workoutSessionId ? `Workout Session` : 'Manual Entry'
      })).sort((a: any, b: any) => b.maxWeight - a.maxWeight)
    : getPersonalRecords();

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="bg-card px-4 py-6 card-shadow">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-foreground">Workout History</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center space-x-2"
          >
            <Filter className="w-4 h-4" />
            <span>Filters</span>
            {hasActiveFilters && (
              <Badge variant="secondary" className="ml-1 px-1 py-0 text-xs">
                {[dateRange !== 'all', exerciseType !== 'all', searchKeyword.trim()].filter(Boolean).length}
              </Badge>
            )}
          </Button>
        </div>
      </header>
      {/* Filters Section */}
      {showFilters && (
        <div className="bg-card border-b border-border px-4 py-4 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search workouts or exercises..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="pl-10"
            />
          </div>
          
          {/* Date Range and Exercise Type */}
          <div className="grid grid-cols-2 gap-3">
            <Select value={dateRange} onValueChange={(value: DateRange) => setDateRange(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">This Week</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
                <SelectItem value="year">This Year</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={exerciseType} onValueChange={(value: ExerciseType) => setExerciseType(value)}>
              <SelectTrigger>
                <SelectValue placeholder="Exercise Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="weightlifting">Weightlifting</SelectItem>
                <SelectItem value="cardio">Cardio</SelectItem>
                <SelectItem value="functional">Functional</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Active Filters & Clear */}
          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <div className="flex flex-wrap gap-2">
                {dateRange !== 'all' && (
                  <Badge variant="outline" className="flex items-center space-x-1">
                    <span>{dateRange === 'today' ? 'Today' : dateRange === 'week' ? 'This Week' : dateRange === 'month' ? 'This Month' : 'This Year'}</span>
                    <X className="w-3 h-3 cursor-pointer" onClick={() => setDateRange('all')} />
                  </Badge>
                )}
                {exerciseType !== 'all' && (
                  <Badge variant="outline" className="flex items-center space-x-1">
                    <span>{exerciseType}</span>
                    <X className="w-3 h-3 cursor-pointer" onClick={() => setExerciseType('all')} />
                  </Badge>
                )}
                {searchKeyword.trim() && (
                  <Badge variant="outline" className="flex items-center space-x-1">
                    <span>"{searchKeyword}"</span>
                    <X className="w-3 h-3 cursor-pointer" onClick={() => setSearchKeyword('')} />
                  </Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="text-muted-foreground hover:text-foreground"
              >
                Clear All
              </Button>
            </div>
          )}
        </div>
      )}
      <main className="px-4 py-6 pb-20">
        {/* Stats Overview */}
        <section className="mb-8">
          {/* Filter Results Summary */}
          {hasActiveFilters && (
            <div className="mb-4 p-3 bg-muted/30 rounded-lg border">
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  Showing {completedSessions.length} workout{completedSessions.length !== 1 ? 's' : ''} 
                  {dateRange !== 'all' && ` from ${dateRange === 'today' ? 'today' : dateRange === 'week' ? 'this week' : dateRange === 'month' ? 'this month' : 'this year'}`}
                  {exerciseType !== 'all' && ` with ${exerciseType} exercises`}
                  {searchKeyword.trim() && ` matching "${searchKeyword}"`}
                </div>
                {completedSessions.length === 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    className="text-xs"
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            </div>
          )}
          
          <div className="grid grid-cols-3 gap-4">
            <Card className="bg-card card-shadow neon-card-hover">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-secondary">{totalWorkouts}</div>
                <div className="text-sm text-muted-foreground">
                  {hasActiveFilters ? 'Filtered' : 'Total'} Workouts
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card card-shadow neon-card-hover">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-accent">{formatDuration(totalTime)}</div>
                <div className="text-sm text-muted-foreground">
                  {hasActiveFilters ? 'Filtered' : 'Total'} Time
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card card-shadow neon-card-hover">
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-[#da6ef5]">{formatCompactNumber(totalVolume)} lbs</div>
                <div className="text-sm text-muted-foreground">
                  {hasActiveFilters ? 'Filtered' : 'Total'} Volume
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Main Tabs */}
        <Tabs defaultValue="history" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="history" className="flex items-center space-x-2">
              <Clock className="w-4 h-4" />
              <span>Workout History</span>
            </TabsTrigger>
            <TabsTrigger value="records" className="flex items-center space-x-2">
              <Trophy className="w-4 h-4" />
              <span>Personal Records</span>
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="history" className="mt-6">

        {/* Favorites Section */}
        {Array.from(favoriteSessions).length > 0 && (
          <section className="mb-8">
            <h2 className="text-xl font-bold mb-4 text-purple-500">⭐ Favorites</h2>
            <div className="space-y-4">
              {completedSessions
                .filter(session => favoriteSessions.has(session.id))
                .map((session) => {
                  const sessionStats = getSessionStats(session);
                  const dynamicWorkoutName = generateWorkoutNameFromExercises(session, exercisesData);
                  return (
                    <Card key={`fav-${session.id}`} className="bg-card card-shadow neon-card-hover border-purple-500/20">
                      <Collapsible 
                        open={expandedSessions.has(session.id)}
                        onOpenChange={() => toggleSessionExpanded(session.id)}
                      >
                        <CollapsibleTrigger asChild>
                          <CardContent className="p-4 cursor-pointer hover:bg-muted/10 transition-colors">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2">
                              {editingSessionId === session.id ? (
                                <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                                  <Input
                                    value={editingName}
                                    onChange={(e) => setEditingName(e.target.value)}
                                    className="h-8 text-sm font-semibold"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveEdit(session.id);
                                      if (e.key === 'Escape') handleCancelEdit();
                                    }}
                                    data-testid={`edit-name-input-${session.id}`}
                                  />
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSaveEdit(session.id);
                                    }}
                                    className="h-8 w-8 p-0 text-green-500 hover:text-green-600"
                                    disabled={updateSessionNameMutation.isPending}
                                    data-testid={`save-name-${session.id}`}
                                  >
                                    <Check className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleCancelEdit();
                                    }}
                                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                    data-testid={`cancel-edit-${session.id}`}
                                  >
                                    <X className="w-4 h-4" />
                                  </Button>
                                </div>
                              ) : (
                                <>
                                  <h3 className="font-semibold text-foreground">{dynamicWorkoutName}</h3>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStartEdit(session.id, session.name);
                                    }}
                                    className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                                    title="Edit Name"
                                    data-testid={`edit-name-${session.id}`}
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </Button>
                                  {expandedSessions.has(session.id) ? 
                                    <ChevronUp className="w-4 h-4 text-muted-foreground" /> : 
                                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                  }
                                </>
                              )}
                            </div>
                            <div className="flex items-center space-x-2 text-sm text-muted-foreground mt-1">
                              <Calendar className="w-3 h-3" />
                              <span>{formatDate(session.startTime)}</span>
                              <span>•</span>
                              <Clock className="w-3 h-3" />
                              <span>{formatTime(session.startTime)}</span>
                            </div>
                          </div>
                          <div className="text-right flex flex-col items-end space-y-2">
                            <div className="flex items-center space-x-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFavorite(session.id);
                                }}
                                className="h-8 w-8 p-0 hover:bg-transparent"
                                title="Remove from Favorites"
                              >
                                <Star className="w-5 h-5 fill-yellow-500 text-yellow-500 hover:text-yellow-600" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 hover:bg-red-50 text-red-500 hover:text-red-600"
                                    title="Delete Workout"
                                    onClick={(e) => e.stopPropagation()}
                                    data-testid={`delete-button-${session.id}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Workout?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete "{session.name}"? This action cannot be undone and will permanently remove this workout from your history.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => handleDeleteWorkout(session.id)}
                                      className="bg-red-500 hover:bg-red-600 text-white"
                                      disabled={deleteWorkoutSessionMutation.isPending}
                                      data-testid={`confirm-delete-${session.id}`}
                                    >
                                      {deleteWorkoutSessionMutation.isPending ? "Deleting..." : "Delete"}
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </div>
                        </div>
                        
                        {/* Quick Stats */}
                        <div className="grid grid-cols-3 gap-4 text-center py-2 bg-purple-500/10 rounded-lg">
                          {(sessionStats as any).type === 'cardio' ? (
                            <>
                              <div>
                                <div className="text-lg font-bold text-foreground">
                                  {Math.floor(((sessionStats as any).totalDuration || 0) / 60)}:{String(((sessionStats as any).totalDuration || 0) % 60).padStart(2, '0')}
                                </div>
                                <div className="text-xs text-muted-foreground">Duration</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground">
                                  {((sessionStats as any).totalDistance || 0).toFixed(2)}
                                </div>
                                <div className="text-xs text-muted-foreground">Miles</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground">{(sessionStats as any).completedExercises}</div>
                                <div className="text-xs text-muted-foreground">Exercises</div>
                              </div>
                            </>
                          ) : (sessionStats as any).type === 'stretch' ? (
                            <>
                              <div>
                                <div className="text-lg font-bold text-foreground">
                                  {Math.floor(((sessionStats as any).totalDuration || 0) / 60)}:{String(((sessionStats as any).totalDuration || 0) % 60).padStart(2, '0')}
                                </div>
                                <div className="text-xs text-muted-foreground">Duration</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground">{(sessionStats as any).totalReps}</div>
                                <div className="text-xs text-muted-foreground">Reps</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground">{(sessionStats as any).completedExercises}</div>
                                <div className="text-xs text-muted-foreground">Exercises</div>
                              </div>
                            </>
                          ) : (
                            <>
                              <div>
                                <div className="text-lg font-bold text-foreground">{(sessionStats as any).totalSets}</div>
                                <div className="text-xs text-muted-foreground">Sets</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground">{(sessionStats as any).totalReps}</div>
                                <div className="text-xs text-muted-foreground">Reps</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground">{formatCompactNumber((sessionStats as any).totalWeight)}</div>
                                <div className="text-xs text-muted-foreground">lbs Volume</div>
                              </div>
                            </>
                          )}
                        </div>
                        
                          </CardContent>
                        </CollapsibleTrigger>
                        
                        <CollapsibleContent>
                          <div className="px-4 pb-4 space-y-4 border-t border-muted">
                            <div className="pt-4">
                              <h4 className="font-medium text-foreground mb-3 flex items-center">
                                <Dumbbell className="w-4 h-4 mr-2" />
                                Exercises Performed
                              </h4>
                              <div className="space-y-3">
                                {(session.exercises || []).filter(ex => ex !== null && ex !== undefined).map((exercise: any, exerciseIndex: number) => {
                                  if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return null;
                                  const completedSets = exercise.sets.filter((set: any) => set.completed);
                                  if (completedSets.length === 0) return null;
                                  
                                  return (
                                    <div key={exerciseIndex} className="bg-muted/30 rounded-lg p-3">
                                      <div className="font-medium text-foreground mb-2">{exercise.name}</div>
                                      <div className="space-y-1">
                                        {completedSets.map((set: any, setIndex: number) => (
                                          <div key={setIndex} className="flex justify-between text-sm">
                                            <span className="text-muted-foreground">Set {set.setNumber}</span>
                                            <span className="text-foreground font-medium">
                                              {(set.weight || 0) > 0 ? `${set.weight || 0} lbs × ${set.reps || 0} reps` : `${set.reps || 0} reps`}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                              
                              {/* Repeat Button */}
                              <div className="flex justify-center mt-4">
                                <Button 
                                  onClick={() => handleRepeatWorkout(session)}
                                  className="bg-purple-500 text-white hover:bg-purple-600 flex items-center space-x-2"
                                >
                                  <Repeat className="w-4 h-4" />
                                  <span>Repeat Workout</span>
                                </Button>
                              </div>
                            </div>
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    </Card>
                  );
                })}
            </div>
          </section>
        )}

        {/* Workout History */}
        <section>
          <h2 className="text-xl font-bold mb-4">Recent Sessions</h2>
          {completedSessions.length === 0 ? (
            <Card className="bg-card card-shadow">
              <CardContent className="p-8 text-center">
                <div className="text-muted-foreground">No completed workouts yet.</div>
                <div className="text-sm text-muted-foreground mt-2">
                  Start your first workout to see your history here!
                </div>
                <Button 
                  onClick={() => setLocation("/app")}
                  className="mt-4 bg-secondary text-secondary-foreground hover:bg-secondary/90"
                >
                  Start Workout
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {completedSessions.map((session) => {
                const sessionStats = getSessionStats(session);
                const dynamicWorkoutName = generateWorkoutNameFromExercises(session, exercisesData);
                return (
                  <Card key={session.id} className="bg-card card-shadow neon-card-hover">
                    <Collapsible 
                      open={expandedSessions.has(session.id)}
                      onOpenChange={() => toggleSessionExpanded(session.id)}
                    >
                      <CollapsibleTrigger asChild>
                        <CardContent className="p-4 cursor-pointer hover:bg-muted/10 transition-colors">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2">
                                {editingSessionId === session.id ? (
                                  <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                                    <Input
                                      value={editingName}
                                      onChange={(e) => setEditingName(e.target.value)}
                                      className="h-8 text-sm font-semibold"
                                      autoFocus
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveEdit(session.id);
                                        if (e.key === 'Escape') handleCancelEdit();
                                      }}
                                      data-testid={`edit-name-input-${session.id}`}
                                    />
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSaveEdit(session.id);
                                      }}
                                      className="h-8 w-8 p-0 text-green-500 hover:text-green-600"
                                      disabled={updateSessionNameMutation.isPending}
                                      data-testid={`save-name-${session.id}`}
                                    >
                                      <Check className="w-4 h-4" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleCancelEdit();
                                      }}
                                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                      data-testid={`cancel-edit-${session.id}`}
                                    >
                                      <X className="w-4 h-4" />
                                    </Button>
                                  </div>
                                ) : (
                                  <>
                                    <h3 className="font-semibold text-foreground">{dynamicWorkoutName}</h3>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleStartEdit(session.id, session.name);
                                      }}
                                      className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                                      title="Edit Name"
                                      data-testid={`edit-name-${session.id}`}
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </Button>
                                    {expandedSessions.has(session.id) ? 
                                      <ChevronUp className="w-4 h-4 text-muted-foreground" /> : 
                                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                                    }
                                  </>
                                )}
                              </div>
                              <div className="flex items-center space-x-2 text-sm text-muted-foreground mt-1">
                                <Calendar className="w-3 h-3" />
                                <span>{formatDate(session.startTime)}</span>
                                <span>•</span>
                                <Clock className="w-3 h-3" />
                                <span>{formatTime(session.startTime)}</span>
                              </div>
                            </div>
                            <div className="text-right flex flex-col items-end space-y-2">
                              <div className="flex items-center space-x-1">
                                {/* Repeat button for non-favorites */}
                                {!favoriteSessions.has(session.id) && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRepeatWorkout(session);
                                    }}
                                    className="h-8 w-8 p-0 hover:bg-transparent"
                                    title="Repeat Workout"
                                  >
                                    <Repeat className="w-4 h-4 text-purple-500 hover:text-purple-600" />
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleFavorite(session.id);
                                  }}
                                  className="h-8 w-8 p-0 hover:bg-transparent"
                                >
                                  <Star 
                                    className={`w-5 h-5 transition-colors ${
                                      favoriteSessions.has(session.id) 
                                        ? 'fill-yellow-500 text-yellow-500 hover:text-yellow-600' 
                                        : 'text-muted-foreground hover:text-yellow-400'
                                    }`}
                                  />
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="h-8 w-8 p-0 hover:bg-red-50 text-red-500 hover:text-red-600"
                                      title="Delete Workout"
                                      onClick={(e) => e.stopPropagation()}
                                      data-testid={`delete-button-${session.id}`}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Delete Workout?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Are you sure you want to delete "{session.name}"? This action cannot be undone and will permanently remove this workout from your history.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => handleDeleteWorkout(session.id)}
                                        className="bg-red-500 hover:bg-red-600 text-white"
                                        disabled={deleteWorkoutSessionMutation.isPending}
                                        data-testid={`confirm-delete-${session.id}`}
                                      >
                                        {deleteWorkoutSessionMutation.isPending ? "Deleting..." : "Delete"}
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                              <div className="text-lg font-bold text-secondary">
                                {session.totalDuration ? formatDuration(session.totalDuration) : "N/A"}
                              </div>
                            </div>
                          </div>
                          
                          {/* Quick Stats */}
                          {session.hasGpsTracking && session.gpsData ? (
                            <div className="grid grid-cols-3 gap-4 text-center py-2 bg-green-500/10 rounded-lg">
                              <div>
                                <div className="text-lg font-bold text-foreground">
                                  {formatDistanceInMiles(session.gpsData.distance || 0)}
                                </div>
                                <div className="text-xs text-muted-foreground">Distance</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground">
                                  {formatSpeedInMph(session.gpsData.averageSpeed || 0)}
                                </div>
                                <div className="text-xs text-muted-foreground">Avg Speed</div>
                              </div>
                              <div>
                                <div className="text-lg font-bold text-foreground flex items-center justify-center gap-1">
                                  <MapPin className="w-4 h-4 text-green-500" />
                                  GPS
                                </div>
                                <div className="text-xs text-muted-foreground">Tracked</div>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-4 text-center py-2 bg-muted/20 rounded-lg">
                              {(sessionStats as any).type === 'cardio' ? (
                                <>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">
                                      {Math.floor(((sessionStats as any).totalDuration || 0) / 60)}:{String(((sessionStats as any).totalDuration || 0) % 60).padStart(2, '0')}
                                    </div>
                                    <div className="text-xs text-muted-foreground">Duration</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">
                                      {((sessionStats as any).totalDistance || 0).toFixed(2)}
                                    </div>
                                    <div className="text-xs text-muted-foreground">Miles</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">{(sessionStats as any).completedExercises}</div>
                                    <div className="text-xs text-muted-foreground">Exercises</div>
                                  </div>
                                </>
                              ) : (sessionStats as any).type === 'stretch' ? (
                                <>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">
                                      {Math.floor(((sessionStats as any).totalDuration || 0) / 60)}:{String(((sessionStats as any).totalDuration || 0) % 60).padStart(2, '0')}
                                    </div>
                                    <div className="text-xs text-muted-foreground">Duration</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">{(sessionStats as any).totalReps}</div>
                                    <div className="text-xs text-muted-foreground">Reps</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">{(sessionStats as any).completedExercises}</div>
                                    <div className="text-xs text-muted-foreground">Exercises</div>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">{(sessionStats as any).totalSets}</div>
                                    <div className="text-xs text-muted-foreground">Sets</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">{(sessionStats as any).totalReps}</div>
                                    <div className="text-xs text-muted-foreground">Reps</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-foreground">{formatCompactNumber((sessionStats as any).totalWeight)}</div>
                                    <div className="text-xs text-muted-foreground">lbs Volume</div>
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </CollapsibleTrigger>
                      
                      <CollapsibleContent>
                        <div className="px-4 pb-4 space-y-4 border-t border-muted">
                          {/* GPS Route Map for cardio workouts */}
                          {session.hasGpsTracking && session.gpsData && session.gpsData.points && session.gpsData.points.length > 0 && (
                            <div className="pt-4">
                              <h4 className="font-medium text-foreground mb-3 flex items-center">
                                <Route className="w-4 h-4 mr-2 text-green-500" />
                                GPS Route
                              </h4>
                              <div className="h-48 rounded-lg overflow-hidden">
                                <GpsMap
                                  locationHistory={session.gpsData.points.map(point => ({
                                    latitude: point.latitude,
                                    longitude: point.longitude,
                                    accuracy: point.accuracy || 0,
                                    speed: point.speed || 0,
                                    timestamp: point.timestamp
                                  }))}
                                  currentLocation={null}
                                  isTracking={false}
                                  className="h-full"
                                />
                              </div>
                              <div className="mt-3 grid grid-cols-2 gap-4 text-sm">
                                <div className="space-y-1">
                                  <div>Max Speed: {formatSpeedInMph(session.gpsData.maxSpeed || 0)}</div>
                                  <div>GPS Points: {session.gpsData.points.length}</div>
                                </div>
                                <div className="space-y-1">
                                  <div>Total Distance: {formatDistanceInMiles(session.gpsData.distance || 0)}</div>
                                  <div>Avg Speed: {formatSpeedInMph(session.gpsData.averageSpeed || 0)}</div>
                                </div>
                              </div>
                            </div>
                          )}
                          
                          <div className="pt-4">
                            <h4 className="font-medium text-foreground mb-3 flex items-center">
                              <Dumbbell className="w-4 h-4 mr-2" />
                              Exercises Performed
                            </h4>
                            <div className="space-y-3">
                              {(session.exercises || []).filter(ex => ex !== null && ex !== undefined).map((exercise, exerciseIndex) => {
                                // Check if exercise has sets before filtering
                                if (!exercise || !exercise.sets || !Array.isArray(exercise.sets)) return null;
                                const completedSets = exercise.sets.filter(set => set.completed);
                                if (completedSets.length === 0) return null;
                                
                                return (
                                  <div key={exerciseIndex} className="bg-muted/30 rounded-lg p-3">
                                    <div className="font-medium text-foreground mb-2">{exercise.name}</div>
                                    {(() => {
                                      // Check if this is a cardio exercise
                                      const isCardioExercise = exercise.name.toLowerCase().includes('walk') || 
                                                              exercise.name.toLowerCase().includes('run') || 
                                                              exercise.name.toLowerCase().includes('jog');
                                      
                                      if (isCardioExercise) {
                                        return (
                                          <div className="space-y-1">
                                            {completedSets.map((set, setIndex) => (
                                              <div key={setIndex} className="flex justify-between text-sm">
                                                <span className="text-muted-foreground">Activity</span>
                                                <span className="text-foreground font-medium">
                                                  {set.reps || 0} lap{(set.reps || 0) !== 1 ? 's' : ''}
                                                </span>
                                              </div>
                                            ))}
                                          </div>
                                        );
                                      } else {
                                        return (
                                          <>
                                            <div className="space-y-1">
                                              {completedSets.map((set, setIndex) => (
                                                <div key={setIndex} className="flex justify-between text-sm">
                                                  <span className="text-muted-foreground">Set {set.setNumber}</span>
                                                  <span className="text-foreground font-medium">
                                                    {(set.weight || 0) > 0 ? `${set.weight || 0} lbs × ${set.reps || 0} reps` : `${set.reps || 0} reps`}
                                                  </span>
                                                </div>
                                              ))}
                                            </div>
                                            <div className="text-xs text-muted-foreground mt-2">
                                              Total: {completedSets.reduce((acc, set) => acc + (set.reps || 0), 0)} reps, {' '}
                                              {formatCompactNumber(completedSets.reduce((acc, set) => acc + ((set.weight || 0) * (set.reps || 0)), 0))} lbs volume
                                            </div>
                                          </>
                                        );
                                      }
                                    })()}
                                  </div>
                                );
                              })}
                            </div>
                            
                            {/* Action Button - only show for favorites */}
                            {favoriteSessions.has(session.id) && (
                              <div className="flex justify-center mt-4">
                                <Button 
                                  onClick={() => handleRepeatWorkout(session)}
                                  className="bg-secondary text-secondary-foreground hover:bg-secondary/90 flex items-center space-x-2"
                                >
                                  <Repeat className="w-4 h-4" />
                                  <span>Repeat Workout</span>
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
          </TabsContent>
          
          <TabsContent value="records" className="mt-6">
            {/* Personal Records Section */}
            <section>
              <h2 className="text-xl font-bold mb-4">Personal Records</h2>
              {personalRecords.length === 0 ? (
                <Card className="bg-card card-shadow">
                  <CardContent className="p-8 text-center">
                    <div className="text-muted-foreground">No personal records yet.</div>
                    <div className="text-sm text-muted-foreground mt-2">
                      Complete workouts with weights to track your records!
                    </div>
                    <Button 
                      onClick={() => setLocation("/app")}
                      className="mt-4 bg-secondary text-secondary-foreground hover:bg-secondary/90"
                    >
                      Start Workout
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {personalRecords.map((record: any, index: number) => (
                    <Card key={record.exercise} className="bg-card card-shadow neon-card-hover">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-yellow-500/20">
                              <Medal className="w-4 h-4 text-yellow-500" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-foreground">{record.exercise}</h3>
                              <div className="text-sm text-muted-foreground">
                                From {record.sessionName}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-2xl font-bold text-yellow-500">
                              {record.maxWeight} lbs
                            </div>
                            <div className="text-xs text-muted-foreground mb-2">
                              {formatDate(record.date)}
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleOpenShareModal(record)}
                              className="flex items-center space-x-1"
                            >
                              <Zap className="w-4 h-4" />
                              <span>Post PR</span>
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </TabsContent>
        </Tabs>

        
      </main>
      <BottomNav currentPage="progress" />
      {/* Share Modal */}
      <Dialog open={showShareModal} onOpenChange={setShowShareModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Share Your Personal Record</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 bg-muted/50 rounded-lg border">
              <div className="flex items-center space-x-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-yellow-500/20">
                  <Medal className="w-4 h-4 text-yellow-500" />
                </div>
                <div>
                  <h3 className="font-semibold">{selectedRecord?.exercise}</h3>
                  <div className="text-2xl font-bold text-yellow-500">
                    {selectedRecord?.maxWeight} lbs
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Post Content:</label>
              <Textarea
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="Share your achievement..."
                className="min-h-[100px] resize-none"
              />
            </div>
          </div>
          <DialogFooter className="flex-row space-x-2 justify-end">
            <Button
              variant="outline"
              onClick={handleCloseShareModal}
            >
              Cancel
            </Button>
            <Button
              className="bg-green-600 hover:bg-green-700 text-white"
              onClick={async () => {
                if (!selectedRecord || !user) return;
                
                try {
                  await apiRequest('POST', '/api/posts', {
                    userId: user.id,
                    content: postContent,
                    type: 'text',
                    privacy: 'global'
                  });
                  
                  toast({
                    title: "PR shared!",
                    description: "Your personal record has been posted to your feed.",
                  });
                  handleCloseShareModal();
                  
                  // Invalidate feed cache to show new post
                  queryClient.invalidateQueries({ queryKey: ["/api/posts/feed", user.id] });
                } catch (error) {
                  console.error('Error sharing PR:', error);
                  toast({
                    title: "Error",
                    description: "Failed to share your PR. Please try again.",
                    variant: "destructive"
                  });
                }
              }}
            >
              <Zap className="w-4 h-4 mr-2" />
              Post
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
