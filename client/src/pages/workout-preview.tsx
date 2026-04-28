import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Play, Edit3, Plus, Minus, RotateCcw, X, Search, Trophy, Star } from "lucide-react";
import AddExerciseModal from "@/components/AddExerciseModal";
import type { Exercise, InsertExercise } from "@shared/schema";
import { insertExerciseSchema } from "@shared/schema";

export default function WorkoutPreview() {
  // ALL HOOKS MUST BE DECLARED FIRST - NO EXCEPTIONS!
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [workoutPlan, setWorkoutPlan] = useState<any>(null);
  const [editingExerciseIndex, setEditingExerciseIndex] = useState<number | null>(null);
  const [showAddExerciseModal, setShowAddExerciseModal] = useState(false);
  const [availableExercises, setAvailableExercises] = useState<Exercise[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState("all");
  const [createForm, setCreateForm] = useState<InsertExercise>({
    name: "",
    category: "weightlifting",
    muscleGroups: [""],
    instructions: "",
    equipment: "",
    userId: null
  });
  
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

  // ALL QUERIES AND MUTATIONS MUST BE DECLARED BEFORE CONDITIONAL LOGIC
  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });
  
  const { data: customExercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises/user", user?.id],
    enabled: !!user?.id,
  });

  const createExerciseMutation = useMutation({
    mutationFn: async (exerciseData: InsertExercise) => {
      const response = await fetch('/api/exercises', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(exerciseData),
      });
      if (!response.ok) throw new Error('Failed to create exercise');
      return response.json();
    },
    onSuccess: (newExercise) => {
      queryClient.invalidateQueries({ queryKey: ['/api/exercises'] });
      queryClient.invalidateQueries({ queryKey: ['/api/exercises/user', user?.id] });
      
      // Add the new exercise to the workout plan directly
      addExerciseDirectlyToWorkout(newExercise);
      
      toast({
        title: "Exercise Created!",
        description: `Created "${createForm.name}" and added to workout`,
      });
      setCreateForm({
        name: "",
        category: "weightlifting", 
        muscleGroups: [""],
        instructions: "",
        equipment: "",
        userId: user?.id || null
      });
    },
  });

  // ALL useEffect HOOKS MUST BE DECLARED BEFORE CONDITIONAL LOGIC
  useEffect(() => {
    // Get workout plan from URL parameters or sessionStorage (for repeat workouts)
    const urlParams = new URLSearchParams(window.location.search);
    const planParam = urlParams.get("plan");
    const planId = urlParams.get("planId");
    const mode = urlParams.get("mode"); // 'schedule' mode for scheduling workouts
    
    if (planParam) {
      try {
        const plan = JSON.parse(decodeURIComponent(planParam));
        plan.mode = mode; // Add mode to the plan
        setWorkoutPlan(plan);
      } catch (error) {
        console.error("Failed to parse workout plan:", error);
        setLocation("/app");
      }
    } else if (planId && planId.startsWith('repeat-')) {
      // Handle repeat workouts from sessionStorage
      const tempPlan = sessionStorage.getItem('tempWorkoutPlan');
      if (tempPlan) {
        try {
          const plan = JSON.parse(tempPlan);
          setWorkoutPlan(plan);
          // Clean up sessionStorage after use
          sessionStorage.removeItem('tempWorkoutPlan');
        } catch (error) {
          console.error("Failed to parse temp workout plan:", error);
          setLocation("/app");
        }
      } else {
        setLocation("/app");
      }
    } else if (planId) {
      // Fetch workout plan from API by ID
      fetch(`/api/workout-plans/${planId}`)
        .then(res => {
          if (!res.ok) throw new Error('Plan not found');
          return res.json();
        })
        .then(plan => {
          plan.mode = mode; // Add mode to the plan
          setWorkoutPlan(plan);
        })
        .catch(error => {
          console.error("Failed to fetch workout plan:", error);
          toast({
            title: "Error",
            description: "Failed to load workout plan",
            variant: "destructive"
          });
          setLocation("/app");
        });
    } else {
      setLocation("/app");
    }
  }, [setLocation, toast]);

  // Filter exercises by category when workout plan is loaded - MUST BE BEFORE CONDITIONAL LOGIC
  useEffect(() => {
    if (workoutPlan && exercises.length > 0) {
      const categoryMap: { [key: string]: string[] } = {
        push: ["chest", "shoulders", "triceps"],
        pull: ["back", "biceps"],
        legs: ["quadriceps", "hamstrings", "glutes", "calves"],
        "chest-back": ["chest", "back"],
        arms: ["biceps", "triceps"],
        cardio: [],
        functional: []
      };

      let workoutCategory = "weightlifting";
      const originalCategory = workoutPlan.category || workoutPlan.name?.toLowerCase();
      const targetMuscleGroups = categoryMap[originalCategory] || [];

      if (originalCategory === "cardio") workoutCategory = "cardio";
      if (originalCategory === "functional") workoutCategory = "functional";

      let filteredExercises = exercises.filter(ex => ex.category === workoutCategory);
      
      if (targetMuscleGroups.length > 0) {
        filteredExercises = filteredExercises.filter(exercise => 
          exercise.muscleGroups.some(muscle => 
            targetMuscleGroups.some(target => 
              muscle.toLowerCase().includes(target.toLowerCase()) || 
              target.toLowerCase().includes(muscle.toLowerCase())
            )
          )
        );
      }

      setAvailableExercises(filteredExercises);
    }
  }, [workoutPlan, exercises]);

  // NOW we can do conditional rendering after all hooks are declared
  if (!user?.id) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center px-4">
        <div className="bg-muted/50 rounded-lg p-6 max-w-md">
          <h2 className="text-xl font-semibold mb-2">Please Log In</h2>
          <p className="text-muted-foreground mb-4">You need to be logged in to preview workouts.</p>
          <Button onClick={() => setLocation('/login')} className="w-full">
            Go to Login
          </Button>
        </div>
      </div>
    );
  }
  
  const getCurrentUserId = () => {
    return user.id;
  };

  // useEffect moved to hooks section above

  if (!workoutPlan) {
    return <div className="min-h-screen bg-background flex items-center justify-center">
      <p className="text-muted-foreground">Loading workout...</p>
    </div>;
  }

  const startWorkout = async () => {
    if (workoutPlan?.mode === 'schedule') {
      // Handle scheduling mode
      try {
        const scheduleResponse = await fetch("/api/scheduled-workouts", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            userId: user.id,
            name: workoutPlan.name,
            category: workoutPlan.category,
            scheduledDate: workoutPlan.scheduledDate,
            scheduledDay: workoutPlan.scheduledDay,
            exercises: workoutPlan.exercises || []
          })
        });
        
        if (!scheduleResponse.ok) throw new Error("Failed to schedule workout");
        
        // Invalidate scheduled workouts cache
        queryClient.invalidateQueries({ queryKey: [`/api/scheduled-workouts`] });
        
        toast({
          title: "Workout Scheduled!",
          description: `${workoutPlan.name} scheduled for ${workoutPlan.scheduledDay} ${workoutPlan.scheduledDate}`
        });
        
        // Navigate back to home
        setLocation("/app");
        
      } catch (error) {
        console.error("Failed to schedule workout:", error);
        toast({
          title: "Error",
          description: "Failed to schedule workout. Please try again.",
          variant: "destructive"
        });
      }
    } else {
      // Handle regular workout starting
      setLocation(`/workout/new?planId=generated&plan=${encodeURIComponent(JSON.stringify(workoutPlan))}`);
    }
  };

  const getExerciseDetails = (exerciseId: string) => {
    // Check both built-in exercises and custom exercises
    return exercises.find(ex => ex.id === exerciseId) || 
           customExercises.find(ex => ex.id === exerciseId);
  };

  const handleExerciseEdit = (exerciseIndex: number) => {
    setEditingExerciseIndex(exerciseIndex);
  };

  const handleExerciseSwap = (newExerciseId: string) => {
    if (editingExerciseIndex === null || !workoutPlan) return;

    const updatedExercises = [...workoutPlan.exercises];
    // Handle both string and object formats
    if (typeof updatedExercises[editingExerciseIndex] === 'string') {
      updatedExercises[editingExerciseIndex] = newExerciseId;
    } else {
      updatedExercises[editingExerciseIndex] = {
        ...updatedExercises[editingExerciseIndex],
        exerciseId: newExerciseId
      };
    }

    setWorkoutPlan({
      ...workoutPlan,
      exercises: updatedExercises
    });
    setEditingExerciseIndex(null);
  };

  const handleAddExercise = () => {
    if (!workoutPlan || availableExercises.length === 0) return;
    setShowAddExerciseModal(true);
  };

  const handleAddNewExercise = (exerciseId: string) => {
    // Check both system exercises and custom exercises
    const exercise = exercises.find(ex => ex.id === exerciseId) || 
                     customExercises.find(ex => ex.id === exerciseId);
    if (!exercise) return;
    
    // Use same format as current workout plan exercises
    const currentFormat = workoutPlan.exercises.length > 0 && typeof workoutPlan.exercises[0] === 'string';
    const newExercise = currentFormat ? exerciseId : {
      exerciseId: exercise.id,
      name: exercise.name,
      sets: 3,
      reps: 10,
    };
    
    const updatedPlan = {
      ...workoutPlan,
      exercises: [...workoutPlan.exercises, newExercise],
    };
    
    setWorkoutPlan(updatedPlan);
    setShowAddExerciseModal(false);
    
    toast({
      title: "Exercise Added!",
      description: `Added ${exercise.name} to your workout`,
    });
  };

  // Helper function to add newly created exercise directly to workout
  const addExerciseDirectlyToWorkout = (newExercise: any) => {
    // Use same format as current workout plan exercises
    const currentFormat = workoutPlan && workoutPlan.exercises.length > 0 && typeof workoutPlan.exercises[0] === 'string';
    const exerciseForWorkout = currentFormat ? newExercise.id : {
      exerciseId: newExercise.id,
      name: newExercise.name,
      sets: 3,
      reps: 10,
    };
    
    const updatedPlan = {
      ...workoutPlan,
      exercises: [...(workoutPlan?.exercises || []), exerciseForWorkout],
    };
    
    setWorkoutPlan(updatedPlan);
    setShowAddExerciseModal(false);
  };

  const handleRemoveExercise = (exerciseIndex: number) => {
    if (!workoutPlan || workoutPlan.exercises.length <= 1) return;

    const updatedExercises = workoutPlan.exercises.filter((_: any, index: number) => index !== exerciseIndex);
    setWorkoutPlan({
      ...workoutPlan,
      exercises: updatedExercises
    });
  };

  const handleReloadWorkout = async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const planParam = urlParams.get("plan");
    if (!planParam) return;

    try {
      const originalPlan = JSON.parse(decodeURIComponent(planParam));
      
      // Regenerate the workout with same parameters
      const response = await fetch("/api/workout-plans/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          category: originalPlan.category || getWorkoutTypeFromName(originalPlan.name),
          duration: originalPlan.estimatedDuration || 45
        })
      });
      
      if (response.ok) {
        const newPlan = await response.json();
        setWorkoutPlan(newPlan);
      }
    } catch (error) {
      console.error("Failed to reload workout:", error);
    }
  };

  const getWorkoutTypeFromName = (name: string) => {
    const nameLower = name.toLowerCase();
    if (nameLower.includes("push")) return "push";
    if (nameLower.includes("pull")) return "pull";
    if (nameLower.includes("legs")) return "legs";
    if (nameLower.includes("chest") || nameLower.includes("back")) return "chest-back";
    if (nameLower.includes("arms")) return "arms";
    if (nameLower.includes("cardio")) return "cardio";
    if (nameLower.includes("functional")) return "functional";
    return "push";
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card px-4 py-3 flex items-center space-x-3 card-shadow relative z-10">
        <Button 
          size="icon" 
          variant="ghost" 
          onClick={() => setLocation("/app")}
          className="rounded-full"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-foreground">{workoutPlan.name}</h1>
          <p className="text-sm text-muted-foreground">
            {workoutPlan.exercises.length} exercises • {workoutPlan.estimatedDuration} min
          </p>
        </div>
        <div className="flex space-x-2">
          <Button size="icon" variant="ghost" onClick={handleReloadWorkout} className="rounded-full">
            <RotateCcw className="w-5 h-5" />
          </Button>
          <Button size="icon" variant="ghost" onClick={handleAddExercise} className="rounded-full">
            <Plus className="w-5 h-5" />
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-20 px-4">
        <div className="mt-6 space-y-4">
          <Card className="bg-card card-shadow">
            <CardHeader>
              <CardTitle className="text-lg">Workout Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground mb-4">{workoutPlan.description}</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-secondary">{workoutPlan.exercises.length}</div>
                  <div className="text-xs text-muted-foreground">Exercises</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-accent">{workoutPlan.estimatedDuration}min</div>
                  <div className="text-xs text-muted-foreground">Duration</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-foreground">Exercises</h3>
            {workoutPlan.exercises.map((planEx: any, index: number) => {
              // Handle both object format (exerciseId) and string format (direct ID)
              const exerciseId = typeof planEx === 'string' ? planEx : planEx.exerciseId;
              const exercise = getExerciseDetails(exerciseId);
              return (
                <Card key={`${exerciseId}-${index}`} className="bg-card card-shadow">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 cursor-pointer" onClick={() => handleExerciseEdit(index)}>
                        <h4 className="font-semibold text-foreground">
                          {index + 1}. {exercise?.name || "Exercise"}
                        </h4>
                        <p className="text-sm text-muted-foreground">
                          {exercise?.muscleGroups?.[0] || "Full body"}
                        </p>
                      </div>
                      <div className="flex space-x-1">
                        <PRIndicator 
                          exerciseName={exercise?.name}
                          userId={user?.id}
                        />
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          className="h-8 w-8"
                          onClick={() => exerciseId && toggleFavoriteExercise(exerciseId)}
                          data-testid={`button-favorite-exercise-${index}`}
                        >
                          <Star 
                            className={`w-4 h-4 ${favoriteExercises.has(exerciseId) ? 'fill-yellow-400 text-yellow-400' : ''}`} 
                          />
                        </Button>
                        <Button 
                          size="icon" 
                          variant="ghost" 
                          className="h-8 w-8"
                          onClick={() => handleExerciseEdit(index)}
                        >
                          <Edit3 className="w-4 h-4" />
                        </Button>
                        {workoutPlan.exercises.length > 1 && (
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleRemoveExercise(index)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                    {exercise?.instructions && (
                      <p className="text-xs text-muted-foreground mt-2">
                        {exercise.instructions}
                      </p>
                    )}
                    {exercise?.equipment && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Equipment: {exercise.equipment}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            
            {/* Add Exercise Button */}
            <Card className="bg-card card-shadow border-2 border-dashed border-muted-foreground/20">
              <CardContent className="p-6">
                <Button 
                  variant="outline" 
                  className="w-full h-16 text-muted-foreground border-dashed"
                  onClick={() => setShowAddExerciseModal(true)}
                >
                  <Plus className="w-5 h-5 mr-2" />
                  Add Exercise
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="mt-8 space-y-3">
            <Button 
              onClick={startWorkout}
              className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90 h-12 text-lg font-semibold"
            >
              <Play className="w-5 h-5 mr-2" />
              {workoutPlan?.mode === 'schedule' ? 'Schedule Workout' : 'Start Workout'}
            </Button>
            <Button 
              onClick={() => setLocation("/")}
              variant="outline"
              className="w-full"
            >
              Back to Home
            </Button>
          </div>
        </div>
      </main>

      {/* Exercise Selection Modal */}
      <Dialog open={editingExerciseIndex !== null} onOpenChange={(open) => !open && setEditingExerciseIndex(null)}>
        <DialogContent className="bg-card border-border max-h-[90vh] w-full max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground">Select Exercise</DialogTitle>
          </DialogHeader>
          
          {/* Search Controls */}
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                placeholder="Search exercises..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="weightlifting">Weightlifting</SelectItem>
                  <SelectItem value="cardio">Cardio</SelectItem>
                  <SelectItem value="functional">Functional</SelectItem>
                  <SelectItem value="stretch-recovery">Stretch & Recovery</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={selectedMuscleGroup} onValueChange={setSelectedMuscleGroup}>
                <SelectTrigger>
                  <SelectValue placeholder="Muscle Group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Groups</SelectItem>
                  <SelectItem value="chest">Chest</SelectItem>
                  <SelectItem value="back">Back</SelectItem>
                  <SelectItem value="shoulders">Shoulders</SelectItem>
                  <SelectItem value="biceps">Biceps</SelectItem>
                  <SelectItem value="triceps">Triceps</SelectItem>
                  <SelectItem value="quadriceps">Quadriceps</SelectItem>
                  <SelectItem value="hamstrings">Hamstrings</SelectItem>
                  <SelectItem value="glutes">Glutes</SelectItem>
                  <SelectItem value="calves">Calves</SelectItem>
                  <SelectItem value="abs">Abs</SelectItem>
                  <SelectItem value="core">Core</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Filtered Exercise List */}
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {(() => {
              console.log('Workout Preview Modal - Total exercises:', [...exercises, ...customExercises].length);
              console.log('Workout Preview Modal - Category filter:', selectedCategory);
              console.log('Workout Preview Modal - Muscle group filter:', selectedMuscleGroup);
              console.log('Workout Preview Modal - Search query:', searchQuery);
              
              // Combine all exercises (built-in + custom)
              const allExercises = [...exercises, ...customExercises];
              
              // Apply filters
              let filteredExercises = allExercises.filter(exercise => {
                // Category filter
                const matchesCategory = selectedCategory === "all" || exercise.category === selectedCategory;
                
                // Muscle group filter
                const matchesMuscleGroup = selectedMuscleGroup === "all" || 
                  exercise.muscleGroups.some((muscle: string) => 
                    muscle.toLowerCase().includes(selectedMuscleGroup.toLowerCase())
                  );
                
                // Search filter
                const matchesSearch = searchQuery === "" || 
                  exercise.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  exercise.muscleGroups.some((muscle: string) => 
                    muscle.toLowerCase().includes(searchQuery.toLowerCase())
                  ) ||
                  (exercise.instructions && exercise.instructions.toLowerCase().includes(searchQuery.toLowerCase()));

                // Debug custom exercises
                if (exercise.userId) {
                  console.log(`Custom exercise "${exercise.name}": category=${exercise.category}, muscleGroups=${exercise.muscleGroups}, matchesCategory=${matchesCategory}, matchesMuscleGroup=${matchesMuscleGroup}`);
                }
                
                return matchesCategory && matchesMuscleGroup && matchesSearch;
              });
              
              console.log('Workout Preview Modal - Filtered exercises:', filteredExercises.length);
              
              return filteredExercises.map((exercise) => (
                <div
                  key={exercise.id}
                  className="bg-background rounded-lg p-3 cursor-pointer hover:bg-muted transition-colors border border-border"
                  onClick={() => handleExerciseSwap(exercise.id)}
                >
                  <h4 className="font-semibold text-foreground">{exercise.name}</h4>
                  <p className="text-xs text-muted-foreground">
                    {exercise.muscleGroups.join(", ")} • {exercise.category}
                  </p>
                  {exercise.instructions && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {exercise.instructions.slice(0, 80)}...
                    </p>
                  )}
                  {exercise.userId && (
                    <p className="text-xs text-blue-400 mt-1">Custom Exercise</p>
                  )}
                </div>
              ));
            })()}
          </div>
          
          <Button 
            onClick={() => setEditingExerciseIndex(null)}
            variant="outline"
            className="w-full"
          >
            Cancel
          </Button>
        </DialogContent>
      </Dialog>

      {/* Enhanced Add Exercise Modal with Search and Create */}
      <Dialog open={showAddExerciseModal} onOpenChange={setShowAddExerciseModal}>
        <DialogContent className="bg-card border-border max-h-[90vh] w-full max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-foreground">Add Exercise</DialogTitle>
          </DialogHeader>
          
          <Tabs defaultValue="search" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="search">Search Exercises</TabsTrigger>
              <TabsTrigger value="create">Create New Exercise</TabsTrigger>
            </TabsList>
            
            <TabsContent value="search" className="space-y-4">
              {/* Search Controls */}
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    placeholder="Search exercises..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="weightlifting">Weightlifting</SelectItem>
                      <SelectItem value="cardio">Cardio</SelectItem>
                      <SelectItem value="functional">Functional</SelectItem>
                      <SelectItem value="stretch-recovery">Stretch & Recovery</SelectItem>
                    </SelectContent>
                  </Select>
                  
                  <Select value={selectedMuscleGroup} onValueChange={setSelectedMuscleGroup}>
                    <SelectTrigger>
                      <SelectValue placeholder="Muscle Group" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Groups</SelectItem>
                      <SelectItem value="chest">Chest</SelectItem>
                      <SelectItem value="back">Back</SelectItem>
                      <SelectItem value="shoulders">Shoulders</SelectItem>
                      <SelectItem value="biceps">Biceps</SelectItem>
                      <SelectItem value="triceps">Triceps</SelectItem>
                      <SelectItem value="quadriceps">Quadriceps</SelectItem>
                      <SelectItem value="hamstrings">Hamstrings</SelectItem>
                      <SelectItem value="glutes">Glutes</SelectItem>
                      <SelectItem value="calves">Calves</SelectItem>
                      <SelectItem value="core">Core</SelectItem>
                      <SelectItem value="flexibility">Flexibility</SelectItem>
                      <SelectItem value="mobility">Mobility</SelectItem>
                      <SelectItem value="recovery">Recovery</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Filtered Exercise List */}
              <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                {(() => {
                  const allExercises = [...exercises, ...customExercises];
                  
                  // Remove duplicates based on exercise ID
                  const uniqueExercises = Array.from(
                    new Map(allExercises.map(ex => [ex.id, ex])).values()
                  );
                  
                  const filteredExercises = uniqueExercises.filter(exercise => {
                    const searchLower = searchQuery.toLowerCase().trim();
                    const exerciseNameLower = exercise.name.toLowerCase();
                    
                    // Improved search prioritizing exact and name matches
                    const matchesSearch = searchQuery === "" || 
                      // Exact match (highest priority)
                      exerciseNameLower === searchLower ||
                      // Name starts with search query
                      exerciseNameLower.startsWith(searchLower) ||
                      // Name contains search query
                      exerciseNameLower.includes(searchLower) ||
                      // Muscle group exact match
                      exercise.muscleGroups.some(mg => mg.toLowerCase() === searchLower) ||
                      // Muscle group partial match
                      exercise.muscleGroups.some(mg => {
                        const mgLower = mg.toLowerCase();
                        return mgLower.includes(searchLower) || searchLower.includes(mgLower);
                      }) ||
                      // Category match
                      exercise.category.toLowerCase() === searchLower;
                    
                    const matchesCategory = selectedCategory === "all" || exercise.category === selectedCategory;
                    const matchesMuscleGroup = selectedMuscleGroup === "all" || 
                      exercise.muscleGroups.some(mg => 
                        mg.toLowerCase() === selectedMuscleGroup.toLowerCase()
                      );
                    
                    // Debug individual exercise filtering (only for custom exercises)
                    if (exercise.userId && searchQuery) {
                      console.log(`Custom exercise "${exercise.name}": category=${exercise.category}, muscleGroups=${exercise.muscleGroups}, matchesSearch=${matchesSearch}, matchesCategory=${matchesCategory}, matchesMuscleGroup=${matchesMuscleGroup}`);
                    }
                    
                    return matchesSearch && matchesCategory && matchesMuscleGroup;
                  });
                  
                  console.log("Workout Preview Modal - Filtered exercises:", filteredExercises.length);

                  if (filteredExercises.length === 0) {
                    return (
                      <div className="text-center py-8 text-muted-foreground">
                        No exercises found matching your criteria
                      </div>
                    );
                  }

                  return filteredExercises.map((exercise) => (
                    <div
                      key={exercise.id}
                      className="bg-background rounded-lg p-3 cursor-pointer hover:bg-muted transition-colors border border-border flex justify-between items-start"
                      onClick={() => handleAddNewExercise(exercise.id)}
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium text-foreground text-sm">{exercise.name}</h4>
                          {exercise.userId && (
                            <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded">
                              Custom
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground capitalize">
                          {exercise.muscleGroups.join(", ")} • {exercise.category}
                        </p>
                        {exercise.equipment && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Equipment: {exercise.equipment}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddNewExercise(exercise.id);
                        }}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                  ));
                })()}
              </div>
            </TabsContent>
            
            <TabsContent value="create" className="space-y-4">
              <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Exercise Name</label>
                  <Input
                    value={createForm.name}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Enter exercise name"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Category</label>
                  <Select 
                    value={createForm.category} 
                    onValueChange={(value) => setCreateForm(prev => ({ ...prev, category: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weightlifting">Weightlifting</SelectItem>
                      <SelectItem value="cardio">Cardio</SelectItem>
                      <SelectItem value="functional">Functional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Primary Muscle Group</label>
                  <Select 
                    value={createForm.muscleGroups[0]} 
                    onValueChange={(value) => setCreateForm(prev => ({ ...prev, muscleGroups: [value, ...prev.muscleGroups.slice(1)] }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select primary muscle group" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="chest">Chest</SelectItem>
                      <SelectItem value="back">Back</SelectItem>
                      <SelectItem value="shoulders">Shoulders</SelectItem>
                      <SelectItem value="biceps">Biceps</SelectItem>
                      <SelectItem value="triceps">Triceps</SelectItem>
                      <SelectItem value="quadriceps">Quadriceps</SelectItem>
                      <SelectItem value="hamstrings">Hamstrings</SelectItem>
                      <SelectItem value="glutes">Glutes</SelectItem>
                      <SelectItem value="calves">Calves</SelectItem>
                      <SelectItem value="core">Core</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Equipment (Optional)</label>
                  <Input
                    value={createForm.equipment || ""}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, equipment: e.target.value }))}
                    placeholder="e.g., Barbell, Dumbbells, Bodyweight"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Instructions (Optional)</label>
                  <Textarea
                    value={createForm.instructions || ""}
                    onChange={(e) => setCreateForm(prev => ({ ...prev, instructions: e.target.value }))}
                    placeholder="Describe how to perform this exercise"
                    className="min-h-[80px]"
                  />
                </div>
              </div>

              <Button
                onClick={() => {
                  if (createForm.name && createForm.category && createForm.muscleGroups[0]) {
                    const userId = getCurrentUserId();
                    console.log('Creating exercise with userId:', userId);
                    createExerciseMutation.mutate({
                      ...createForm,
                      userId: userId
                    });
                  }
                }}
                disabled={!createForm.name || !createForm.category || !createForm.muscleGroups[0] || createExerciseMutation.isPending}
                className="w-full"
              >
                {createExerciseMutation.isPending ? "Creating..." : "Create Exercise"}
              </Button>
            </TabsContent>
          </Tabs>

          <Button 
            onClick={() => setShowAddExerciseModal(false)}
            variant="outline"
            className="w-full"
          >
            Close
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// PR Indicator Component
function PRIndicator({ exerciseName, userId }: { exerciseName?: string; userId?: string }) {
  const { data: pr, isLoading } = useQuery({
    queryKey: ["/api/personal-records", userId, exerciseName],
    queryFn: async () => {
      if (!userId || !exerciseName) return null;
      const response = await fetch(`/api/personal-records/${userId}/${encodeURIComponent(exerciseName)}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!userId && !!exerciseName,
  });

  if (isLoading) {
    return (
      <Button 
        size="icon" 
        variant="ghost" 
        className="h-8 w-8 text-muted-foreground"
        title="Loading PR..."
      >
        <Trophy className="w-4 h-4" />
      </Button>
    );
  }

  if (!pr || !pr.weight) return null;

  return (
    <div className="flex items-center space-x-1 text-sm text-yellow-500">
      <Trophy className="w-4 h-4" />
      <span className="font-medium">{pr.weight} lbs</span>
    </div>
  );
}