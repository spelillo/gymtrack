import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Target, Calendar, TrendingUp, Play, Edit, Trash2, Dumbbell, Sparkles, Zap, X } from "lucide-react";
import type { Goal, Exercise } from "@shared/schema";
import ExerciseSelector from "./exercise-selector";

interface GoalsPanelProps {
  userId: string;
  onStartGoalWorkout?: (goalId: string) => void;
}

const goalTypes = [
  { value: "weight_loss", label: "Weight Loss", color: "bg-red-100 text-red-800" },
  { value: "weight_gain", label: "Weight Gain", color: "bg-green-100 text-green-800" },
  { value: "strength", label: "Strength", color: "bg-blue-100 text-blue-800" }
];

const goalCategories = [
  { value: "fitness", label: "General Fitness" },
  { value: "strength", label: "Strength Training" },
  { value: "cardio", label: "Cardiovascular" },
  { value: "flexibility", label: "Flexibility & Mobility" }
];

export default function GoalsPanel({ userId, onStartGoalWorkout }: GoalsPanelProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [showExerciseSelector, setShowExerciseSelector] = useState(false);
  const [selectedGoalForExercises, setSelectedGoalForExercises] = useState<string>("");
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState<string>("none");
  const [preferredExercises, setPreferredExercises] = useState<string[]>([]);
  const [showGoalWorkoutGenerator, setShowGoalWorkoutGenerator] = useState(false);
  const [selectedGoalForWorkout, setSelectedGoalForWorkout] = useState<Goal | null>(null);
  const [goalWorkoutOptions, setGoalWorkoutOptions] = useState({
    goalId: "",
    category: "",
    duration: 45,
    includeGoalExercises: true
  });
  const [updateProgressGoal, setUpdateProgressGoal] = useState<Goal | null>(null);
  const [quickProgressValue, setQuickProgressValue] = useState<string>("");
  const [showGoalPostModal, setShowGoalPostModal] = useState(false);
  const [completedGoal, setCompletedGoal] = useState<Goal | null>(null);
  const [goalPostContent, setGoalPostContent] = useState('');

  // Fetch user goals
  const { data: goals = [], isError: goalsError } = useQuery<Goal[]>({
    queryKey: ["/api/goals", userId],
    queryFn: async () => {
      const res = await fetch(`/api/goals/${userId}`);
      if (!res.ok) {
        throw new Error('Failed to fetch goals');
      }
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: !!userId,
  });

  // Fetch exercises for specific exercise goals
  const { data: exercises = [], isLoading: exercisesLoading } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
    queryFn: () => fetch('/api/exercises').then(res => {
      if (!res.ok) throw new Error('Failed to fetch exercises');
      return res.json();
    }),
  });

  // Create goal mutation
  const createGoalMutation = useMutation({
    mutationFn: (goalData: any) => apiRequest("POST", "/api/goals", goalData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals", userId] });
      setShowCreateModal(false);
      resetFormStates();
      toast({ 
        title: "🎯 Goal created successfully!", 
        description: "Your new goal has been added to your tracker." 
      });
    },
    onError: () => {
      toast({ 
        title: "Failed to create goal", 
        description: "Please try again or check your input.",
        variant: "destructive" 
      });
    }
  });

  // Update goal mutation
  const updateGoalMutation = useMutation({
    mutationFn: ({ goalId, updates }: { goalId: string; updates: any }) => 
      apiRequest("PATCH", `/api/goals/${goalId}`, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals", userId] });
      setEditingGoal(null);
      toast({ title: "Goal updated successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to update goal", variant: "destructive" });
    }
  });

  // Delete goal mutation
  const deleteGoalMutation = useMutation({
    mutationFn: (goalId: string) => apiRequest("DELETE", `/api/goals/${goalId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals", userId] });
      toast({ title: "Goal deleted successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to delete goal", variant: "destructive" });
    }
  });

  const handleSubmitGoal = (formData: FormData) => {
    const goalData = {
      userId,
      title: formData.get("title") as string,
      description: formData.get("description") as string,
      type: formData.get("type") as string,
      category: formData.get("category") as string,
      currentValue: formData.get("currentValue") ? parseFloat(formData.get("currentValue") as string) : 0,
      targetValue: formData.get("targetValue") ? parseFloat(formData.get("targetValue") as string) : null,
      startingValue: formData.get("startingValue") ? parseFloat(formData.get("startingValue") as string) : null,
      unit: formData.get("unit") as string,
      deadline: formData.get("deadline") as string || null,
      priority: formData.get("priority") as string,
      exerciseId: formData.get("exerciseId") as string || null,
      targetExerciseWeight: formData.get("targetExerciseWeight") ? parseFloat(formData.get("targetExerciseWeight") as string) : null,
      targetTime: formData.get("targetTime") ? parseInt(formData.get("targetTime") as string) : null,
      targetDistance: formData.get("targetDistance") ? parseFloat(formData.get("targetDistance") as string) : null,
    };

    if (editingGoal) {
      updateGoalMutation.mutate({ goalId: editingGoal.id, updates: goalData });
    } else {
      createGoalMutation.mutate(goalData);
    }
  };

  const calculateProgress = (goal: Goal): number => {
    if (!goal.targetValue || goal.targetValue === 0) return 0;
    const current = goal.currentValue || 0;
    const target = goal.targetValue;
    
    if (goal.type === "weight_loss") {
      // For weight loss, we need a starting point to calculate progress
      // If no starting point is recorded, assume current value was the starting point
      const startingValue = goal.startingValue || current;
      if (startingValue <= target) return 100; // Already at or below target
      
      const totalToLose = startingValue - target;
      const alreadyLost = startingValue - current;
      const progress = Math.min((alreadyLost / totalToLose) * 100, 100);
      return Math.max(progress, 0);
    } else {
      // For weight_gain and strength, higher is better
      return Math.min((current / target) * 100, 100);
    }
  };

  // Get unique muscle groups from exercises with fallback options
  const fallbackMuscleGroups = [
    "Chest", "Back", "Shoulders", "Arms", "Biceps", "Triceps", 
    "Legs", "Quads", "Hamstrings", "Glutes", "Calves", "Core", "Abs"
  ];
  
  const muscleGroups = Array.from(
    new Set([
      ...exercises.flatMap(ex => ex.muscleGroups || []),
      ...fallbackMuscleGroups
    ])
  ).sort();

  // Get exercises for selected muscle group
  const muscleGroupExercises = selectedMuscleGroup && selectedMuscleGroup !== "none"
    ? exercises.filter(ex => ex.muscleGroups?.includes(selectedMuscleGroup))
    : [];



  const resetFormStates = () => {
    setSelectedMuscleGroup("none");
    setPreferredExercises([]);
    setEditingGoal(null);
    setUpdateProgressGoal(null);
    setQuickProgressValue("");
  };

  // Quick progress update
  const updateProgressMutation = useMutation({
    mutationFn: ({ goalId, newProgress }: { goalId: string; newProgress: number }) => 
      apiRequest("PATCH", `/api/goals/${goalId}`, { currentValue: newProgress }),
    onSuccess: (_, { newProgress }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals", userId] });
      const goal = updateProgressGoal;
      setUpdateProgressGoal(null);
      setQuickProgressValue("");
      
      // Check if goal is completed
      const isGoalCompleted = goal && (
        goal.type === "weight_loss" 
          ? newProgress <= (goal.targetValue || 0)
          : newProgress >= (goal.targetValue || 0)
      );
      
      if (isGoalCompleted) {
        // Show goal posting modal with pre-filled content
        setCompletedGoal(goal);
        setGoalPostContent(`I reached my goal of ${goal.title}! 🎯 Target: ${goal.targetValue} ${goal.unit || 'lbs'}`);
        setShowGoalPostModal(true);
        
        toast({ 
          title: "🎉 Congratulations! Goal Completed!", 
          description: `You've reached your target of ${goal.targetValue} ${goal.unit || 'lbs'}!`,
          duration: 6000,
        });
      } else {
        toast({ 
          title: "✅ Progress updated!", 
          description: `New progress: ${newProgress} ${goal?.unit || ''}`
        });
      }
    },
    onError: () => {
      toast({ title: "Failed to update progress", variant: "destructive" });
    }
  });

  const getGoalTypeInfo = (type: string) => {
    return goalTypes.find(gt => gt.value === type) || goalTypes[0];
  };

  const priorityColors = {
    low: "bg-gray-100 text-gray-800",
    medium: "bg-blue-100 text-blue-800", 
    high: "bg-red-100 text-red-800"
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-foreground">Your Goals</h3>
        <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-primary">
              <Plus className="w-4 h-4 mr-2" />
              Add Goal
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby="goal-dialog-description">
            <DialogHeader>
              <DialogTitle>{editingGoal ? "Edit Goal" : "Create New Goal"}</DialogTitle>
            </DialogHeader>
            <div id="goal-dialog-description" className="sr-only">
              Create or edit your fitness goal with target values, deadlines, and preferred exercises
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              handleSubmitGoal(formData);
            }} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="title">Goal Title</Label>
                  <Input 
                    id="title" 
                    name="title" 
                    placeholder="e.g., Lose 20 pounds"
                    defaultValue={editingGoal?.title || ""}
                    required 
                  />
                </div>
                <div>
                  <Label htmlFor="type">Goal Type</Label>
                  <Select name="type" defaultValue={editingGoal?.type || ""} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select goal type" />
                    </SelectTrigger>
                    <SelectContent>
                      {goalTypes.map(type => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea 
                  id="description" 
                  name="description" 
                  placeholder="Describe your goal in detail..."
                  defaultValue={editingGoal?.description || ""}
                  className="min-h-[60px]"
                />
              </div>

              {/* Muscle Group Selection */}
              <div className="space-y-2">
                <div>
                  <Label htmlFor="muscleGroup">Target Muscle Group (optional)</Label>
                  <Select 
                    value={selectedMuscleGroup} 
                    onValueChange={setSelectedMuscleGroup}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select muscle group" />
                    </SelectTrigger>
                    <SelectContent className="max-h-48 overflow-y-auto" side="bottom" align="start">
                      <SelectItem value="none">None selected</SelectItem>
                      {muscleGroups.map(group => (
                        <SelectItem key={group} value={group}>
                          {group}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Preferred Exercises */}
                {selectedMuscleGroup && selectedMuscleGroup !== "none" && (
                  <div className="space-y-2">
                    <Label>Preferred Exercises</Label>
                    {muscleGroupExercises.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 max-h-32 overflow-y-auto border border-border rounded-lg p-3 bg-secondary/10">
                        {muscleGroupExercises.map(exercise => (
                          <div key={exercise.id} className="flex items-center space-x-3 p-2 rounded-md hover:bg-secondary/20 transition-colors">
                            <input
                              type="checkbox"
                              id={`exercise-${exercise.id}`}
                              checked={preferredExercises.includes(exercise.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setPreferredExercises([...preferredExercises, exercise.id]);
                                } else {
                                  setPreferredExercises(preferredExercises.filter(id => id !== exercise.id));
                                }
                              }}
                              className="w-4 h-4 rounded border-border text-primary focus:ring-primary focus:ring-2 focus:ring-offset-0"
                            />
                            <label 
                              htmlFor={`exercise-${exercise.id}`} 
                              className="text-sm font-medium cursor-pointer flex-1 text-foreground"
                            >
                              {exercise.name}
                            </label>
                          </div>
                        ))}
                      </div>
                    ) : exercisesLoading ? (
                      <div className="border border-border rounded-lg p-4 bg-secondary/10 text-center">
                        <p className="text-sm text-muted-foreground">
                          Loading exercises...
                        </p>
                      </div>
                    ) : (
                      <div className="border border-border rounded-lg p-4 bg-secondary/10 text-center">
                        <p className="text-sm text-muted-foreground">
                          No exercises found for "{selectedMuscleGroup}".
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Currently have {exercises.length} total exercises loaded. {exercisesLoading ? 'Still loading...' : 'Load completed.'}
                        </p>
                      </div>
                    )}
                    {preferredExercises.length > 0 && (
                      <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-2">
                        <p className="text-xs font-medium text-green-700 dark:text-green-300 text-center">
                          ✅ {preferredExercises.length} exercise{preferredExercises.length > 1 ? 's' : ''} selected
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Select name="category" defaultValue={editingGoal?.category || ""} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {goalCategories.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="priority">Priority</Label>
                  <Select name="priority" defaultValue={editingGoal?.priority || "medium"}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="currentValue">Current Value</Label>
                  <Input 
                    id="currentValue" 
                    name="currentValue" 
                    type="number" 
                    step="0.1"
                    placeholder="0.0"
                    defaultValue={editingGoal?.currentValue?.toString() || "0"}
                  />
                </div>
                <div>
                  <Label htmlFor="targetValue">Target Value</Label>
                  <Input 
                    id="targetValue" 
                    name="targetValue" 
                    type="number" 
                    step="0.1"
                    placeholder="0.0"
                    defaultValue={editingGoal?.targetValue?.toString() || ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="unit">Unit of Measurement</Label>
                  <Select name="unit" defaultValue={editingGoal?.unit || "lbs"} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select unit" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lbs">Pounds (lbs)</SelectItem>
                      <SelectItem value="kg">Kilograms (kg)</SelectItem>
                      <SelectItem value="reps">Repetitions (reps)</SelectItem>
                      <SelectItem value="minutes">Minutes</SelectItem>
                      <SelectItem value="miles">Miles</SelectItem>
                      <SelectItem value="km">Kilometers (km)</SelectItem>
                      <SelectItem value="sets">Sets</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="deadline">Deadline</Label>
                  <Input 
                    id="deadline" 
                    name="deadline" 
                    type="date"
                    defaultValue={editingGoal?.deadline ? new Date(editingGoal.deadline).toISOString().split('T')[0] : ""}
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    resetFormStates();
                    setShowCreateModal(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createGoalMutation.isPending || updateGoalMutation.isPending}>
                  {editingGoal ? "Update Goal" : "Create Goal"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Progress Update Modal */}
        <Dialog open={!!updateProgressGoal} onOpenChange={() => setUpdateProgressGoal(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Update Progress</DialogTitle>
              <DialogDescription>
                Update your current progress for "{updateProgressGoal?.title}". 
                {updateProgressGoal?.targetValue && ` Target: ${updateProgressGoal.targetValue} ${updateProgressGoal.unit}`}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="progressValue">Current Progress</Label>
                <Input
                  id="progressValue"
                  type="number"
                  step="0.1"
                  value={quickProgressValue}
                  onChange={(e) => setQuickProgressValue(e.target.value)}
                  placeholder={`Enter current ${updateProgressGoal?.unit || 'value'}`}
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setUpdateProgressGoal(null)}
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    const newProgress = parseFloat(quickProgressValue);
                    if (!isNaN(newProgress) && updateProgressGoal) {
                      updateProgressMutation.mutate({ goalId: updateProgressGoal.id, newProgress });
                    }
                  }}
                  disabled={updateProgressMutation.isPending || !quickProgressValue}
                >
                  Update Progress
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Goal-Based Workout Generator Modal */}
        <Dialog open={showGoalWorkoutGenerator} onOpenChange={setShowGoalWorkoutGenerator}>
          <DialogContent className="max-w-xl" aria-describedby="goal-workout-generator-description">
            <DialogHeader>
              <DialogTitle>Generate Workout: {selectedGoalForWorkout?.title}</DialogTitle>
              <DialogDescription id="goal-workout-generator-description">
                Create a custom workout plan based on your goal with the ability to add exercises
              </DialogDescription>
            </DialogHeader>
            
            {selectedGoalForWorkout && (
              <div className="space-y-4">
                {/* Goal Progress */}
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
                  <h4 className="font-medium mb-2">Goal: {selectedGoalForWorkout.title}</h4>
                  <div className="text-sm text-muted-foreground">
                    {selectedGoalForWorkout.description}
                  </div>
                  {selectedGoalForWorkout.targetValue && (
                    <div className="mt-2">
                      <div className="flex justify-between text-sm">
                        <span>Progress</span>
                        <span>{selectedGoalForWorkout.currentValue || 0} / {selectedGoalForWorkout.targetValue} {selectedGoalForWorkout.unit}</span>
                      </div>
                      <Progress value={calculateProgress(selectedGoalForWorkout)} className="h-2 mt-1" />
                    </div>
                  )}
                </div>

                {/* Duration Selection */}
                <div>
                  <label className="text-sm font-medium text-foreground mb-2 block">Workout Duration</label>
                  <Select 
                    value={goalWorkoutOptions.duration.toString()} 
                    onValueChange={(value) => setGoalWorkoutOptions({...goalWorkoutOptions, duration: parseInt(value)})}
                  >
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="30">30 minutes (3-4 exercises)</SelectItem>
                      <SelectItem value="45">45 minutes (4-5 exercises)</SelectItem>
                      <SelectItem value="60">60 minutes (5-6 exercises)</SelectItem>
                      <SelectItem value="75">75 minutes (6-7 exercises)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Category Display */}
                <div>
                  <p className="text-sm text-muted-foreground">
                    Workout Type: <span className="font-medium capitalize">{goalWorkoutOptions.category}</span>
                  </p>
                </div>
                
                <div className="flex space-x-2">
                  <Button 
                    variant="outline" 
                    className="flex-1"
                    onClick={() => setShowGoalWorkoutGenerator(false)}
                  >
                    Cancel
                  </Button>
                  <Button 
                    className="flex-1"
                    onClick={async () => {
                      try {
                        const response = await fetch("/api/workout-plans/generate", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            userInput: `${goalWorkoutOptions.category} workout for ${selectedGoalForWorkout.title}`,
                            category: goalWorkoutOptions.category,
                            duration: goalWorkoutOptions.duration,
                            goalId: goalWorkoutOptions.goalId
                          })
                        });
                        
                        if (!response.ok) throw new Error("Failed to generate workout");
                        
                        const generatedPlan = await response.json();
                        
                        // Navigate to workout preview page with goal context
                        window.location.href = `/workout/preview?plan=${encodeURIComponent(JSON.stringify(generatedPlan))}&goalId=${goalWorkoutOptions.goalId}`;
                        setShowGoalWorkoutGenerator(false);
                      } catch (error) {
                        console.error("Failed to generate goal workout:", error);
                        toast({
                          title: "Error",
                          description: "Failed to generate workout. Please try again.",
                          variant: "destructive"
                        });
                      }
                    }}
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    Generate Workout
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>

      {!goals || goals.length === 0 ? (
        <Card className="bg-card card-shadow">
          <CardContent className="p-6 text-center">
            <Target className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h4 className="text-lg font-medium mb-2">No Goals Set</h4>
            <p className="text-muted-foreground mb-4">
              Set your first fitness goal to get personalized workout recommendations!
            </p>
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Goal
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {(goals || []).slice(0, 3).map((goal) => {
            const typeInfo = getGoalTypeInfo(goal.type);
            const progress = calculateProgress(goal);
            const isCompleted = goal.status === "completed";
            
            return (
              <Card key={goal.id} className="bg-card card-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h4 className="font-medium text-foreground">{goal.title}</h4>
                        <Badge className={typeInfo.color}>{typeInfo.label}</Badge>
                      </div>
                      {goal.description && (
                        <p className="text-sm text-muted-foreground mb-2">{goal.description}</p>
                      )}
                      
                      {/* Progress Display */}
                      {goal.targetValue && (
                        <div className="text-sm font-medium mb-2">
                          <span className="text-primary">{goal.currentValue || 0}</span>
                          <span className="text-muted-foreground"> / {goal.targetValue} {goal.unit}</span>
                        </div>
                      )}
                      
                      {goal.deadline && (
                        <div className="flex items-center text-sm text-muted-foreground mb-2">
                          <Calendar className="w-4 h-4 mr-1" />
                          Due: {new Date(goal.deadline).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center space-x-1">
                      {goal.targetValue && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setUpdateProgressGoal(goal);
                            setQuickProgressValue(goal.currentValue?.toString() || "0");
                          }}
                          title="Update progress"
                        >
                          <TrendingUp className="w-4 h-4" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedGoalForExercises(goal.id);
                          setShowExerciseSelector(true);
                        }}
                        title="Select supporting exercises"
                      >
                        <Dumbbell className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingGoal(goal);
                          setShowCreateModal(true);
                        }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => deleteGoalMutation.mutate(goal.id)}
                        disabled={deleteGoalMutation.isPending}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {goal.targetValue && (
                    <div className="mb-3">
                      <div className="flex justify-between text-sm mb-1">
                        <span>Progress</span>
                        <span>{goal.currentValue} / {goal.targetValue} {goal.unit}</span>
                      </div>
                      <Progress value={progress} className="h-2" />
                      <div className="text-xs text-muted-foreground mt-1">
                        {progress.toFixed(1)}% complete
                      </div>
                    </div>
                  )}

                  {/* Linked Exercises */}
                  <LinkedExercises goalId={goal.id} />

                  <div className="flex justify-between items-center">
                    <div className="flex items-center text-sm text-muted-foreground">
                      <TrendingUp className="w-4 h-4 mr-1" />
                      {goal.status}
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelectedGoalForWorkout(goal);
                        setGoalWorkoutOptions({
                          goalId: goal.id,
                          category: goal.type === 'strength' ? 'weightlifting' : 
                                   goal.type === 'endurance' ? 'cardio' : 'functional',
                          duration: 45,
                          includeGoalExercises: true
                        });
                        setShowGoalWorkoutGenerator(true);
                      }}
                      disabled={isCompleted}
                    >
                      <Play className="w-4 h-4 mr-2" />
                      Start Workout
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {goals.length > 3 && (
        <div className="text-center">
          <Button variant="outline" size="sm">
            View All Goals ({goals.length})
          </Button>
        </div>
      )}

      {/* Progress Update Modal */}
      <Dialog open={!!updateProgressGoal} onOpenChange={() => setUpdateProgressGoal(null)}>
        <DialogContent aria-describedby="progress-dialog-description">
          <DialogHeader>
            <DialogTitle>Update Progress - {updateProgressGoal?.title}</DialogTitle>
          </DialogHeader>
          <div id="progress-dialog-description" className="sr-only">
            Update your current progress value for this goal
          </div>
          <div className="space-y-4">
            <div>
              <Label htmlFor="progressValue">Current Progress</Label>
              <Input 
                id="progressValue"
                type="number"
                step="0.1"
                placeholder="Enter current value"
                value={quickProgressValue}
                onChange={(e) => setQuickProgressValue(e.target.value)}
                autoFocus
              />
              {updateProgressGoal && (
                <div className="text-sm text-muted-foreground mt-1">
                  Target: {updateProgressGoal.targetValue} {updateProgressGoal.unit}
                </div>
              )}
            </div>
            <div className="flex justify-end space-x-2">
              <Button 
                variant="outline" 
                onClick={() => setUpdateProgressGoal(null)}
              >
                Cancel
              </Button>
              <Button 
                onClick={() => {
                  if (updateProgressGoal && quickProgressValue) {
                    updateProgressMutation.mutate({
                      goalId: updateProgressGoal.id,
                      newProgress: parseFloat(quickProgressValue)
                    });
                  }
                }}
                disabled={updateProgressMutation.isPending || !quickProgressValue}
              >
                Update Progress
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Goal Achievement Post Modal */}
      <Dialog open={showGoalPostModal} onOpenChange={setShowGoalPostModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-green-500" />
              Share Your Achievement
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="flex items-center space-x-3">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-500/20">
                  <Target className="w-4 h-4 text-green-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-green-800">{completedGoal?.title}</h3>
                  <div className="text-sm text-green-600">
                    Goal Completed! 🎉
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Post Content:</label>
              <Textarea
                value={goalPostContent}
                onChange={(e) => setGoalPostContent(e.target.value)}
                placeholder="Share your achievement..."
                className="min-h-[100px] resize-none"
              />
            </div>
          </div>
          <div className="flex justify-between gap-2">
            <Button
              variant="outline"
              onClick={() => setShowGoalPostModal(false)}
              className="flex-1"
            >
              <X className="w-4 h-4 mr-2" />
              Skip Posting
            </Button>
            <Button
              className="bg-green-600 hover:bg-green-700 text-white flex-1"
              onClick={async () => {
                if (!completedGoal || !user) return;
                
                try {
                  await apiRequest('POST', '/api/posts', {
                    userId: user.id,
                    content: goalPostContent,
                    type: 'text',
                    privacy: 'global'
                  });
                  
                  toast({
                    title: "Goal achievement shared!",
                    description: "Your achievement has been posted to your feed.",
                  });
                  setShowGoalPostModal(false);
                  
                  // Invalidate feed cache to show new post
                  queryClient.invalidateQueries({ queryKey: ["/api/posts/feed", user.id] });
                } catch (error) {
                  console.error('Error sharing goal achievement:', error);
                  toast({
                    title: "Error",
                    description: "Failed to share your achievement. Please try again.",
                    variant: "destructive"
                  });
                }
              }}
            >
              <Zap className="w-4 h-4 mr-2" />
              Post Achievement
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Exercise Selector Modal */}
      <ExerciseSelector 
        goalId={selectedGoalForExercises}
        isOpen={showExerciseSelector}
        onClose={() => {
          setShowExerciseSelector(false);
          setSelectedGoalForExercises("");
        }}
      />
    </div>
  );
}

// Component to display linked exercises for a goal
function LinkedExercises({ goalId }: { goalId: string }) {
  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/goals", goalId, "exercises"],
    queryFn: () => fetch(`/api/goals/${goalId}/exercises`).then(res => res.json()),
    enabled: !!goalId,
  });

  // Ensure exercises is an array and has content
  if (!Array.isArray(exercises) || exercises.length === 0) return null;

  return (
    <div className="mb-3">
      <div className="text-xs text-muted-foreground mb-2 flex items-center">
        <Dumbbell className="w-3 h-3 mr-1" />
        Supporting Exercises ({exercises.length})
      </div>
      <div className="flex flex-wrap gap-1">
        {exercises.slice(0, 3).map(exercise => (
          <Badge key={exercise.id} variant="secondary" className="text-xs">
            {exercise.name}
          </Badge>
        ))}
        {exercises.length > 3 && (
          <Badge variant="secondary" className="text-xs">
            +{exercises.length - 3} more
          </Badge>
        )}
      </div>
    </div>
  );
}