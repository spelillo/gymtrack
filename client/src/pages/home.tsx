import { useEffect, useState, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dumbbell, Zap, Activity, Plus, Play, Sparkles, Trash2, Pause, Heart, MapPin, User, Sun, Moon, Clock, BookOpen, Search, Star, Trophy, HelpCircle, X } from "lucide-react";
import BottomNav from "@/components/bottom-nav";
import FloatingAction from "@/components/floating-action";
import WorkoutCard from "@/components/workout-card";
import ActiveWorkoutBanner from "@/components/active-workout-banner";

import WeeklyPlannerPanel from "@/components/weekly-planner-panel";

import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/contexts/theme-context";
import type { WorkoutPlan, WorkoutSession } from "@shared/schema";

// Auth wrapper component
function AuthenticatedHome() {
  const [, setLocation] = useLocation();
  const { user, isAuthenticated, isSessionChecked } = useAuth();

  // Redirect to login only after session check is complete and user is not authenticated
  useEffect(() => {
    if (isSessionChecked && !isAuthenticated && !user) {
      setLocation("/login");
    }
  }, [isSessionChecked, isAuthenticated, user, setLocation]);

  // Show loading while checking authentication
  if (!isSessionChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }
  
  // If session check is done but not authenticated, show nothing (redirect is pending)
  if (!isAuthenticated && !user) {
    return null;
  }

  // Render the main home component only when authenticated
  return <HomeContent user={user} />;
}

// Main home component (only renders when authenticated)
function HomeContent({ user }: { user: any }) {
  const [, setLocation] = useLocation();
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [generatorModalOpen, setGeneratorModalOpen] = useState(false);
  const [generatorOptions, setGeneratorOptions] = useState({
    category: "",
    duration: 45
  });
  const { toast } = useToast();
  
  // Exercise Library state
  const [libraryModalOpen, setLibraryModalOpen] = useState(false);
  const [librarySearchQuery, setLibrarySearchQuery] = useState("");
  const [libraryCategoryFilter, setLibraryCategoryFilter] = useState("all");
  const [libraryMuscleGroupFilter, setLibraryMuscleGroupFilter] = useState("all");
  const [libraryActiveTab, setLibraryActiveTab] = useState("browse");
  const [favoriteExercises, setFavoriteExercises] = useState<Set<string>>(() => {
    const saved = localStorage.getItem('favoriteExercises');
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });
  
  const [howToUseOpen, setHowToUseOpen] = useState(false);

  // Custom exercise form state
  const [newExercise, setNewExercise] = useState({
    name: "",
    category: "",
    muscleGroups: [] as string[],
    equipment: "",
    instructions: ""
  });
  
  // Fetch workout plans
  const { data: workoutPlans = [] } = useQuery<WorkoutPlan[]>({
    queryKey: ["/api/workout-plans"],
  });

  // Fetch recent workout sessions
  const { data: recentSessions = [] } = useQuery<WorkoutSession[]>({
    queryKey: [`/api/workout-sessions`, user?.id],
    queryFn: () => fetch(`/api/workout-sessions?userId=${user?.id}`).then(res => res.json()),
    enabled: !!user?.id,
  });

  // Fetch scheduled workouts
  const { data: scheduledWorkouts = [] } = useQuery<any[]>({
    queryKey: [`/api/scheduled-workouts`, user?.id],
    queryFn: () => fetch(`/api/scheduled-workouts/${user?.id}`).then(res => res.json()),
    enabled: !!user?.id,
  });

  // Ensure scheduledWorkouts is always an array
  const safeScheduledWorkouts = Array.isArray(scheduledWorkouts) ? scheduledWorkouts : [];
  
  // Fetch all exercises for the library
  const { data: allExercises = [] } = useQuery<any[]>({
    queryKey: ["/api/exercises"],
  });
  
  // Fetch user's custom exercises
  const { data: customExercises = [] } = useQuery<any[]>({
    queryKey: [`/api/exercises/user/${user?.id}`],
    enabled: !!user?.id,
  });
  
  // Create custom exercise mutation
  const createExerciseMutation = useMutation({
    mutationFn: async (exerciseData: any) => {
      const payload = {
        ...exerciseData,
        userId: user?.id || null,
        muscleGroups: exerciseData.muscleGroups
      };
      
      const response = await fetch("/api/exercises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to create exercise");
      }
      return response.json();
    },
    onSuccess: (exercise) => {
      queryClient.invalidateQueries({ queryKey: ["/api/exercises"] });
      queryClient.invalidateQueries({ queryKey: [`/api/exercises/user/${user?.id}`] });
      toast({
        title: "Exercise Created!",
        description: `"${exercise.name}" has been added to the library.`,
      });
      
      // Reset form
      setNewExercise({
        name: "",
        category: "",
        muscleGroups: [],
        equipment: "",
        instructions: ""
      });
      setLibraryActiveTab("browse");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create exercise. Please try again.",
        variant: "destructive",
      });
    }
  });
  
  // Toggle favorite exercise
  const toggleFavoriteExercise = (exerciseId: string) => {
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
  };
  
  // Handle muscle group toggle for custom exercise
  const handleMuscleGroupToggle = (muscleGroup: string) => {
    setNewExercise(prev => ({
      ...prev,
      muscleGroups: prev.muscleGroups.includes(muscleGroup)
        ? prev.muscleGroups.filter(mg => mg !== muscleGroup)
        : [...prev.muscleGroups, muscleGroup]
    }));
  };
  
  const handleCreateExercise = () => {
    if (!newExercise.name || !newExercise.category || newExercise.muscleGroups.length === 0) {
      toast({
        title: "Missing Information",
        description: "Please fill in name, category, and at least one muscle group.",
        variant: "destructive",
      });
      return;
    }
    createExerciseMutation.mutate(newExercise);
  };
  
  // Filter exercises for library
  const combinedExercises = [...allExercises, ...customExercises];
  const uniqueLibraryExercises = Array.from(
    new Map(combinedExercises.map(ex => [ex.id, ex])).values()
  );
  
  const filteredLibraryExercises = uniqueLibraryExercises.filter(exercise => {
    const searchLower = librarySearchQuery.toLowerCase().trim();
    const exerciseNameLower = exercise.name.toLowerCase();
    
    const matchesSearch = librarySearchQuery === "" || 
      exerciseNameLower.includes(searchLower) ||
      exercise.muscleGroups?.some((mg: string) => mg.toLowerCase().includes(searchLower)) ||
      exercise.category?.toLowerCase().includes(searchLower);
    
    const matchesCategory = libraryCategoryFilter === "all" || exercise.category === libraryCategoryFilter;
    
    const matchesMuscleGroup = libraryMuscleGroupFilter === "all" || 
      exercise.muscleGroups?.some((mg: string) => 
        mg.toLowerCase() === libraryMuscleGroupFilter.toLowerCase()
      );
    
    return matchesSearch && matchesCategory && matchesMuscleGroup;
  });
  
  const muscleGroupOptions = [
    "chest", "back", "shoulders", "biceps", "triceps", "forearms",
    "quadriceps", "hamstrings", "glutes", "calves", "core", "full body",
    "flexibility", "mobility", "recovery"
  ];

  // Use authenticated user
  const testUser = user;

  const workoutTypes = [
    {
      id: "weightlifting",
      name: "Weightlifting",
      description: "Build strength & muscle",
      icon: Dumbbell,
      color: "bg-primary",
      subcategories: [
        { id: "push", name: "Push", description: "Chest, shoulders, triceps" },
        { id: "pull", name: "Pull", description: "Back, biceps" },
        { id: "legs", name: "Legs", description: "Quads, hamstrings, glutes" },
        { id: "chest-back", name: "Chest/Back", description: "Upper body focus" },
        { id: "arms", name: "Arms", description: "Biceps, triceps" },
      ]
    },
    {
      id: "cardio",
      name: "Cardio & Conditioning", 
      description: "Improve endurance",
      icon: Zap,
      color: "bg-destructive",
    },
    {
      id: "stretch-recovery",
      name: "Stretch & Recovery",
      description: "Flexibility & wellness",
      icon: Heart,
      color: "bg-pink-500",
    },
  ];

  const [selectedWorkoutType, setSelectedWorkoutType] = useState<string>("");
  const [showSubcategories, setShowSubcategories] = useState<boolean>(false);

  const handleWorkoutTypeSelect = (category: string) => {

    const workoutType = workoutTypes.find(t => t.id === category);
    
    if (workoutType?.subcategories) {
      setSelectedWorkoutType(category);
      setShowSubcategories(true);
    } else {
      setSelectedCategory(category);
      setGeneratorOptions(prev => ({ ...prev, category }));
      setGeneratorModalOpen(true);
    }
  };

  const handleSubcategorySelect = async (subcategory: string) => {
    // Generate randomized workout based on subcategory - use strict keywords for filtering
    const subcategoryToInput: { [key: string]: string } = {
      "push": "push",      // ONLY chest, shoulders, triceps
      "pull": "pull",      // ONLY back and biceps  
      "legs": "legs",      // ONLY quads, hamstrings, glutes, calves
      "chest-back": "chest back",  // ONLY chest and back muscles
      "arms": "arms"       // ONLY biceps and triceps
    };

    const userInput = subcategoryToInput[subcategory] || subcategory;
    setShowSubcategories(false);
    
    try {
      toast({
        title: "Generating workout...",
        description: "Creating a randomized workout for you",
      });
      
      const response = await fetch("/api/workout-plans/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userInput: `45 minute ${userInput} workout` })
      });
      
      if (!response.ok) throw new Error("Failed to generate workout");
      
      const generatedPlan = await response.json();
      
      // Navigate to workout preview with generated plan
      const encodedPlan = encodeURIComponent(JSON.stringify({
        id: "generated",
        ...generatedPlan
      }));
      setLocation(`/workout/preview?plan=${encodedPlan}`);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate workout. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handlePlanSelect = (planId: string) => {
    // Create new workout session and navigate to it
    setLocation(`/workout/new?planId=${planId}`);
  }

  const handleStartGoalWorkout = async (goalId: string) => {
    try {
      const response = await fetch(`/api/goals/${goalId}/generate-workout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (!response.ok) throw new Error('Failed to generate workout');
      
      const workoutPlan = await response.json();
      
      toast({
        title: "Goal-based workout generated!",
        description: `${workoutPlan.name} is ready to start`
      });
      
      // Navigate to workout preview with the generated plan
      setLocation(`/workout/preview?planId=generated&name=${encodeURIComponent(workoutPlan.name)}&category=${workoutPlan.category}&goalId=${goalId}`);
    } catch (error) {
      toast({
        title: "Failed to generate workout",
        description: "Please try again later",
        variant: "destructive"
      });
    }
  };

  const filteredPlans = selectedCategory 
    ? workoutPlans.filter(plan => plan.category === selectedCategory)
    : workoutPlans;

  // Temporarily allow access without authentication for testing
  // if (!isAuthenticated || !user) {
  //   return null;
  // }

  // Calculate quick stats
  const thisWeekSessions = recentSessions.filter(session => {
    const sessionDate = new Date(session.startTime);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    return sessionDate > weekAgo;
  });

  const totalTime = recentSessions.reduce((acc, session) => {
    return acc + (session.totalDuration || 0);
  }, 0);

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };





  const handleGenerateWorkout = async () => {
    if (!generatorOptions.category) return;
    
    try {
      // Convert generator options to user input string
      const categoryName = workoutTypes.find(t => t.id === generatorOptions.category)?.name || generatorOptions.category;
      const userInput = `${generatorOptions.duration} minute ${categoryName} workout`;
      
      const response = await fetch("/api/workout-plans/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ userInput })
      });
      
      if (!response.ok) throw new Error("Failed to generate workout");
      
      const generatedPlan = await response.json();
      
      // Navigate to workout preview page
      setLocation(`/workout/preview?plan=${encodeURIComponent(JSON.stringify(generatedPlan))}`);
      setGeneratorModalOpen(false);
    } catch (error) {
      console.error("Failed to generate workout:", error);
      toast({
        title: "Error",
        description: "Failed to generate workout. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Delete active workout session
  const deleteSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await fetch(`/api/workout-sessions/${sessionId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete workout session');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/workout-sessions/active', user?.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/workout-sessions', user?.id] });
      toast({
        title: "Workout Deleted",
        description: "Active workout has been removed",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to delete workout session",
        variant: "destructive",
      });
    },
  });



  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card px-4 py-3 flex items-center justify-between card-shadow relative z-10">
        <div className="flex items-center space-x-3">
          <div>
            <h2 className="text-lg font-bold text-foreground">{user?.username}</h2>
          </div>
        </div>
        
        <div className="flex items-center space-x-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setHowToUseOpen(true)}
            className="p-2 hover:bg-muted rounded-full"
          >
            <HelpCircle className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleTheme}
            className="p-2 hover:bg-muted rounded-full"
            data-testid="button-theme-toggle"
          >
            {theme === "dark" ? (
              <Sun className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
            ) : (
              <Moon className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
            )}
          </Button>
        </div>
      </header>

      {/* How to Use Guide */}
      <Dialog open={howToUseOpen} onOpenChange={setHowToUseOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-primary" />
              How to Use LifeBud
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Starting a Workout</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>Pick a category: Weightlifting, Cardio, or Stretch & Recovery</li>
                <li>For weightlifting, choose a split: Push, Pull, Legs, Chest/Back, or Arms</li>
                <li>A randomized workout is generated every time</li>
                <li>Preview your exercises before starting — add, remove, or rearrange them</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Tracking Your Sets</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>A live timer runs from the moment you start</li>
                <li>Log weight and reps for each set, then tap the checkmark to complete it</li>
                <li>Progress dots at the top turn green as you finish each exercise</li>
                <li>Tap any dot to jump to that exercise</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Finishing a Workout</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>Tap "Finish Workout" — your session saves automatically</li>
                <li>Duration, exercises, sets, and weights are all recorded</li>
                <li>Hit "Cancel" to discard the session without saving</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Workout History</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>View every completed workout in the Progress tab</li>
                <li>Filter by date, exercise type, or keyword</li>
                <li>Star workouts as favorites for quick access</li>
                <li>Tap "Repeat" on any past workout to do it again</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Personal Records</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>PRs are tracked automatically when you lift heavier than before</li>
                <li>View all your records in the Progress tab</li>
                <li>Share any PR to the social feed</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Exercise Library</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>Browse 500+ exercises by category, muscle group, or equipment</li>
                <li>Search by name and star your favorites</li>
                <li>Create your own custom exercises</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Weekly Planner</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>Assign workouts to any day, Sunday through Saturday</li>
                <li>Each week is independent — plans don't carry over</li>
                <li>Completed workouts get marked off automatically</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Social Feed</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>Share PRs, completed workouts, and achievements</li>
                <li>Connect with other LifeBud users</li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-foreground mb-1.5">Profile & Account</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>View your account details and profile settings</li>
                <li>Submit feedback or contact support</li>
              </ul>
            </div>

          </div>
        </DialogContent>
      </Dialog>
      {/* Main Content */}
      <main className="pb-20 px-4">
        {/* Weekly Schedule - Commented out for initial launch 
        <section className="mt-6 mb-8">
          <h3 className="text-xl font-bold mb-4 text-foreground">Schedule</h3>
          <div className="grid grid-cols-7 gap-2">
            {[
              { day: 'S', date: '8/10', name: 'Sunday' },
              { day: 'M', date: '8/11', name: 'Monday', isToday: true },
              { day: 'T', date: '8/12', name: 'Tuesday' },
              { day: 'W', date: '8/13', name: 'Wednesday' },
              { day: 'T', date: '8/14', name: 'Thursday' },
              { day: 'F', date: '8/15', name: 'Friday' },
              { day: 'S', date: '8/16', name: 'Saturday' }
            ].map((dayInfo, index) => {
              // Find scheduled workout for this day
              const scheduledWorkout = safeScheduledWorkouts.find(w => w.scheduledDate === dayInfo.date);
              
              return (
                <div key={index} className="text-center">
                  <Card className={`card-shadow cursor-pointer hover:shadow-lg transition-all ${
                    dayInfo.isToday ? 'bg-yellow-100 border-yellow-300' : 'bg-card'
                  }`}>
                    <CardContent className="p-3">
                      <div className={`text-xs font-medium mb-1 ${
                        dayInfo.isToday ? 'text-yellow-800' : 'text-muted-foreground'
                      }`}>
                        {dayInfo.day}
                      </div>
                      <div className={`text-sm font-bold mb-2 ${
                        dayInfo.isToday ? 'text-yellow-900' : 'text-foreground'
                      }`}>
                        {dayInfo.date.split('/')[1]}
                      </div>
                      
                      {scheduledWorkout ? (
                        <div className="space-y-1">
                          <div className={`text-xs px-2 py-1 rounded-full ${
                            dayInfo.isToday 
                              ? 'bg-yellow-200 text-yellow-800' 
                              : 'bg-primary/10 text-primary'
                          }`}>
                            {scheduledWorkout.name}
                          </div>
                          <Button 
                            size="sm" 
                            variant={dayInfo.isToday ? "default" : "outline"}
                            className={`w-full text-xs px-2 py-1 h-6 ${
                              dayInfo.isToday 
                                ? 'bg-yellow-600 hover:bg-yellow-700 text-white' 
                                : ''
                            }`}
                            onClick={() => {
                              // Create a workout plan from scheduled workout and start it
                              const encodedPlan = encodeURIComponent(JSON.stringify({
                                id: "generated",
                                name: scheduledWorkout.name,
                                exercises: scheduledWorkout.exercises || [],
                                category: scheduledWorkout.category
                              }));
                              setLocation(`/workout/new?plan=${encodedPlan}`);
                            }}
                          >
                            Start
                          </Button>
                        </div>
                      ) : (
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className={`w-6 h-6 p-0 rounded-full ${
                            dayInfo.isToday 
                              ? 'border-yellow-500 text-yellow-700 hover:bg-yellow-200' 
                              : 'border-muted text-muted-foreground hover:bg-muted'
                          }`}
                          onClick={() => {
                            // Navigate to workout builder for this day
                            setLocation(`/workout/schedule?date=${dayInfo.date}&day=${dayInfo.name}`);
                          }}
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>
        </section>
        */}



        {/* Exercise Library Button - Centered */}
        <section className="mb-6">
          <div className="flex justify-center">
            <Card 
              className="bg-gradient-to-r from-purple-500 to-purple-600 card-shadow cursor-pointer hover:shadow-[0_0_25px_rgba(168,85,247,0.5)] transition-all w-48"
              onClick={() => setLibraryModalOpen(true)}
            >
              <CardContent className="p-4 flex flex-col items-center justify-center text-center">
                <div className="bg-white bg-opacity-20 rounded-lg p-3 mb-2">
                  <BookOpen className="w-6 h-6 text-white" />
                </div>
                <h4 className="text-sm font-semibold text-white">Exercise Library</h4>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Workout Types - Full Width Cards */}
        <section className="mb-8">
          <h3 className="text-xl font-bold mb-4 text-center">Start New Workout</h3>
          <p className="text-muted-foreground mb-6 text-center text-sm">Select a workout type below</p>
          <div className="space-y-3">
            {/* Weightlifting - Navy Blue Glow */}
            <Card 
              className="bg-gradient-to-r from-[#1e3a5f] to-[#2d4a6f] card-shadow cursor-pointer hover:shadow-[0_0_25px_rgba(30,58,95,0.6)] transition-all border border-blue-900/30"
              onClick={() => handleWorkoutTypeSelect("weightlifting")}
            >
              <CardContent className="p-4 flex items-center space-x-4">
                <div className="bg-white bg-opacity-15 rounded-lg p-3">
                  <Dumbbell className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-white">Weightlifting</h4>
                  <p className="text-xs text-white/70">Build strength & muscle</p>
                </div>
              </CardContent>
            </Card>

            {/* Cardio + GPS - Green Glow */}
            <Card 
              className="bg-gradient-to-r from-green-600 to-green-700 card-shadow cursor-pointer hover:shadow-[0_0_25px_rgba(74,222,128,0.5)] transition-all border border-green-500/30"
              onClick={() => setLocation("/cardio")}
            >
              <CardContent className="p-4 flex items-center space-x-4">
                <div className="bg-white bg-opacity-15 rounded-lg p-3">
                  <MapPin className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-white">Cardio + GPS</h4>
                  <p className="text-xs text-white/70">Real-time GPS tracking</p>
                </div>
              </CardContent>
            </Card>

            {/* Cardio & Conditioning - Red Glow */}
            <Card 
              className="bg-gradient-to-r from-red-600 to-red-700 card-shadow cursor-pointer hover:shadow-[0_0_25px_rgba(239,68,68,0.5)] transition-all border border-red-500/30"
              onClick={() => handleWorkoutTypeSelect("cardio")}
            >
              <CardContent className="p-4 flex items-center space-x-4">
                <div className="bg-white bg-opacity-15 rounded-lg p-3">
                  <Zap className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-white">Cardio & Conditioning</h4>
                  <p className="text-xs text-white/70">Improve endurance</p>
                </div>
              </CardContent>
            </Card>

            {/* Stretch & Recovery - Pink Glow */}
            <Card 
              className="bg-gradient-to-r from-pink-500 to-pink-600 card-shadow cursor-pointer hover:shadow-[0_0_25px_rgba(236,72,153,0.5)] transition-all border border-pink-400/30"
              onClick={() => handleWorkoutTypeSelect("stretch-recovery")}
            >
              <CardContent className="p-4 flex items-center space-x-4">
                <div className="bg-white bg-opacity-15 rounded-lg p-3">
                  <Heart className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-white">Stretch & Recovery</h4>
                  <p className="text-xs text-white/70">Flexibility & wellness</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>



        {/* Weekly Planner Panel */}
        <section className="mb-8">
          <WeeklyPlannerPanel userId={testUser.id} onStartDayWorkout={(exercises) => {
            const today = new Date();
            const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
            const plan = {
              id: "generated",
              name: `${dayNames[today.getDay()]} Workout`,
              category: "weightlifting",
              exercises: exercises.map(ex => ({
                exerciseId: ex.exerciseId,
                name: ex.name,
                exerciseType: ex.exerciseType || 'weights',
                sets: ex.sets || [{ setNumber: 1, reps: 10, weight: 0, completed: false }]
              }))
            };
            const encodedPlan = encodeURIComponent(JSON.stringify(plan));
            setLocation(`/workout/new?plan=${encodedPlan}`);
          }} />
        </section>




      </main>
      {/* Plan Selection Modal */}
      <Dialog open={planModalOpen} onOpenChange={setPlanModalOpen}>
        <DialogContent className="bg-card border-border max-h-96">
          <DialogHeader>
            <DialogTitle className="text-foreground">Select Workout Plan</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-64 overflow-y-auto">
            {filteredPlans.map((plan) => (
              <div
                key={plan.id}
                className="bg-background rounded-lg p-4 cursor-pointer hover:bg-muted transition-colors"
                onClick={() => handlePlanSelect(plan.id)}
              >
                <h4 className="font-semibold text-foreground mb-2">{plan.name}</h4>
                <p className="text-sm text-muted-foreground mb-2">
                  {plan.exercises.length} exercises • {plan.estimatedDuration} min
                </p>
                <div className="text-xs text-muted-foreground">{plan.description}</div>
              </div>
            ))}
          </div>
          <Button 
            onClick={() => setPlanModalOpen(false)}
            className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90"
          >
            Cancel
          </Button>
        </DialogContent>
      </Dialog>
      {/* Subcategory Selection Modal */}
      <Dialog open={showSubcategories} onOpenChange={setShowSubcategories}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Select Workout Type</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {workoutTypes.find(t => t.id === selectedWorkoutType)?.subcategories?.map((subcat) => (
              <div
                key={subcat.id}
                className="bg-background rounded-lg p-4 cursor-pointer hover:bg-muted transition-colors border border-border"
                onClick={() => handleSubcategorySelect(subcat.id)}
              >
                <h4 className="font-semibold text-foreground mb-1">{subcat.name}</h4>
                <p className="text-sm text-muted-foreground">{subcat.description}</p>
              </div>
            ))}
          </div>
          <Button 
            onClick={() => setShowSubcategories(false)}
            variant="outline"
            className="w-full"
          >
            Back
          </Button>
        </DialogContent>
      </Dialog>
      {/* Workout Generator Modal */}
      <Dialog open={generatorModalOpen} onOpenChange={setGeneratorModalOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="text-foreground">Generate Custom Workout</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div>
              <p className="text-lg font-semibold text-foreground mb-2">
                {workoutTypes.find(t => t.id === generatorOptions.category)?.name || "Workout"} Training
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                {workoutTypes.find(t => t.id === generatorOptions.category)?.description}
              </p>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-2 block">Duration</label>
              <Select 
                value={generatorOptions.duration.toString()} 
                onValueChange={(value) => setGeneratorOptions({...generatorOptions, duration: parseInt(value)})}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 minutes (3 exercises)</SelectItem>
                  <SelectItem value="45">45 minutes (4-5 exercises)</SelectItem>
                  <SelectItem value="60">60 minutes (5-6 exercises)</SelectItem>
                  <SelectItem value="75">75 minutes (6-7 exercises)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex space-x-3">
              <Button 
                onClick={() => setGeneratorModalOpen(false)}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleGenerateWorkout}
                disabled={!generatorOptions.category}
                className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/90"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Workout
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Exercise Library Modal */}
      <Dialog open={libraryModalOpen} onOpenChange={setLibraryModalOpen}>
        <DialogContent className="bg-card border-border max-h-[85vh] w-full max-w-md flex flex-col overflow-hidden">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="text-foreground flex items-center">
              <BookOpen className="w-5 h-5 mr-2 text-purple-500" />
              Exercise Library
            </DialogTitle>
          </DialogHeader>
          
          <Tabs value={libraryActiveTab} onValueChange={setLibraryActiveTab} className="w-full flex flex-col flex-1 overflow-hidden">
            <TabsList className="grid w-full grid-cols-2 flex-shrink-0">
              <TabsTrigger value="browse">Browse Exercises</TabsTrigger>
              <TabsTrigger value="create">Add Exercise</TabsTrigger>
            </TabsList>
            
            <TabsContent value="browse" className="space-y-4 flex-1 overflow-y-auto mt-4">
              {/* Search Input */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  data-testid="input-library-search"
                  placeholder="Search exercises..."
                  value={librarySearchQuery}
                  onChange={(e) => setLibrarySearchQuery(e.target.value)}
                  className="pl-10 bg-input border-border text-foreground"
                />
              </div>
              
              {/* Category Filter */}
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={libraryCategoryFilter} onValueChange={setLibraryCategoryFilter}>
                  <SelectTrigger className="bg-input border-border text-foreground">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    <SelectItem value="weightlifting">Weightlifting</SelectItem>
                    <SelectItem value="cardio">Cardio</SelectItem>
                    <SelectItem value="functional">Functional</SelectItem>
                    <SelectItem value="stretch-recovery">Stretch & Recovery</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {/* Muscle Group Filter */}
              <div className="space-y-2">
                <Label>Muscle Group</Label>
                <Select value={libraryMuscleGroupFilter} onValueChange={setLibraryMuscleGroupFilter}>
                  <SelectTrigger className="bg-input border-border text-foreground">
                    <SelectValue placeholder="All Muscle Groups" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Muscle Groups</SelectItem>
                    <SelectItem value="chest">Chest</SelectItem>
                    <SelectItem value="back">Back</SelectItem>
                    <SelectItem value="shoulders">Shoulders</SelectItem>
                    <SelectItem value="biceps">Biceps</SelectItem>
                    <SelectItem value="triceps">Triceps</SelectItem>
                    <SelectItem value="forearms">Forearms</SelectItem>
                    <SelectItem value="quadriceps">Quadriceps</SelectItem>
                    <SelectItem value="hamstrings">Hamstrings</SelectItem>
                    <SelectItem value="glutes">Glutes</SelectItem>
                    <SelectItem value="calves">Calves</SelectItem>
                    <SelectItem value="core">Core</SelectItem>
                    <SelectItem value="full body">Full Body</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {/* Exercise Count */}
              <div className="text-sm text-muted-foreground">
                Showing {filteredLibraryExercises.length} of {uniqueLibraryExercises.length} exercises
              </div>
              
              {/* Exercise List */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
                {filteredLibraryExercises.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    {librarySearchQuery ? "No exercises found matching your search." : "No exercises available."}
                  </div>
                ) : (
                  filteredLibraryExercises.map((exercise) => (
                    <Card
                      key={exercise.id}
                      className="hover:bg-muted/50 transition-colors"
                    >
                      <CardContent className="p-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold text-foreground text-sm">{exercise.name}</h4>
                            <p className="text-xs text-muted-foreground capitalize">
                              {exercise.muscleGroups?.join(", ") || "N/A"} • {exercise.category}
                            </p>
                            {exercise.userId && (
                              <span className="text-xs bg-purple-500/10 text-purple-500 px-2 py-0.5 rounded mt-1 inline-block">
                                Custom
                              </span>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={() => toggleFavoriteExercise(exercise.id)}
                          >
                            <Star 
                              className={`w-4 h-4 ${
                                favoriteExercises.has(exercise.id) 
                                  ? 'fill-yellow-500 text-yellow-500' 
                                  : 'text-muted-foreground'
                              }`} 
                            />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="create" className="space-y-4 flex-1 overflow-y-auto mt-4">
              <div className="space-y-4 pr-2">
                {/* Exercise Name */}
                <div className="space-y-2">
                  <Label htmlFor="lib-exercise-name">Exercise Name *</Label>
                  <Input
                    id="lib-exercise-name"
                    placeholder="e.g., My Custom Push-up"
                    value={newExercise.name}
                    onChange={(e) => setNewExercise(prev => ({ ...prev, name: e.target.value }))}
                    className="bg-input border-border text-foreground"
                  />
                </div>
                
                {/* Category */}
                <div className="space-y-2">
                  <Label>Category *</Label>
                  <Select value={newExercise.category} onValueChange={(value) => setNewExercise(prev => ({ ...prev, category: value }))}>
                    <SelectTrigger className="bg-input border-border text-foreground">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weightlifting">Weightlifting</SelectItem>
                      <SelectItem value="cardio">Cardio</SelectItem>
                      <SelectItem value="functional">Functional</SelectItem>
                      <SelectItem value="stretch-recovery">Stretch & Recovery</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {/* Muscle Groups */}
                <div className="space-y-2">
                  <Label>Muscle Groups * (select one or more)</Label>
                  <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                    {muscleGroupOptions.map((muscleGroup) => (
                      <Button
                        key={muscleGroup}
                        type="button"
                        size="sm"
                        variant={newExercise.muscleGroups.includes(muscleGroup) ? "default" : "outline"}
                        className="text-xs capitalize"
                        onClick={() => handleMuscleGroupToggle(muscleGroup)}
                      >
                        {muscleGroup}
                      </Button>
                    ))}
                  </div>
                </div>
                
                {/* Equipment (Optional) */}
                <div className="space-y-2">
                  <Label htmlFor="lib-exercise-equipment">Equipment</Label>
                  <Input
                    id="lib-exercise-equipment"
                    placeholder="e.g., Dumbbells, Barbell, None"
                    value={newExercise.equipment}
                    onChange={(e) => setNewExercise(prev => ({ ...prev, equipment: e.target.value }))}
                    className="bg-input border-border text-foreground"
                  />
                </div>
                
                {/* Instructions (Optional) */}
                <div className="space-y-2">
                  <Label htmlFor="lib-exercise-instructions">Instructions</Label>
                  <Textarea
                    id="lib-exercise-instructions"
                    placeholder="Brief description of how to perform this exercise..."
                    value={newExercise.instructions}
                    onChange={(e) => setNewExercise(prev => ({ ...prev, instructions: e.target.value }))}
                    className="bg-input border-border text-foreground h-20 text-xs"
                  />
                </div>
              </div>
              
              {/* Create Button */}
              <Button
                onClick={handleCreateExercise}
                disabled={createExerciseMutation.isPending || !newExercise.name || !newExercise.category || newExercise.muscleGroups.length === 0}
                className="w-full bg-purple-500 hover:bg-purple-600 text-white"
              >
                {createExerciseMutation.isPending ? (
                  <>
                    <Dumbbell className="w-4 h-4 mr-2 animate-pulse" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Add to Library
                  </>
                )}
              </Button>
            </TabsContent>
          </Tabs>
          
          <Button 
            onClick={() => setLibraryModalOpen(false)}
            variant="outline"
            className="w-full mt-4 flex-shrink-0"
          >
            Close
          </Button>
        </DialogContent>
      </Dialog>
      {/* Active Workout Banner - appears above bottom nav when workout is active */}
      <ActiveWorkoutBanner userId={user?.id || ''} />
      <BottomNav currentPage="home" />
    </div>
  );
}

// Export the authenticated wrapper as the default
export default function Home() {
  return <AuthenticatedHome />;
}
