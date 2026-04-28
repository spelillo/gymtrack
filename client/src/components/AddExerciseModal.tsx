import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Plus, Dumbbell, Trophy, Filter } from "lucide-react";
import type { Exercise } from "@shared/schema";

interface AddExerciseModalProps {
  open: boolean;
  onClose: () => void;
  onAddExercise: (exerciseIdOrObject: string | any) => void;
  availableExercises: Exercise[];
  userId: string;
}

export default function AddExerciseModal({ 
  open, 
  onClose, 
  onAddExercise, 
  availableExercises,
  userId 
}: AddExerciseModalProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [muscleGroupFilter, setMuscleGroupFilter] = useState("all");
  const [activeTab, setActiveTab] = useState("search");

  // Custom exercise form state
  const [newExercise, setNewExercise] = useState({
    name: "",
    category: "",
    muscleGroups: [] as string[],
    equipment: "",
    instructions: ""
  });

  // Get user's custom exercises
  const { data: customExercises = [] } = useQuery<Exercise[]>({
    queryKey: [`/api/exercises/user/${userId}`],
  });

  // Create custom exercise mutation
  const createExerciseMutation = useMutation({
    mutationFn: async (exerciseData: any) => {
      const payload = {
        ...exerciseData,
        userId: userId || null,
        muscleGroups: exerciseData.muscleGroups
      };
      console.log("Sending exercise data:", payload);
      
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
      queryClient.invalidateQueries({ queryKey: [`/api/exercises/user/${userId}`] });
      toast({
        title: "Exercise Created!",
        description: `"${exercise.name}" has been added to your custom exercises.`,
      });
      
      // Reset form
      setNewExercise({
        name: "",
        category: "",
        muscleGroups: [],
        equipment: "",
        instructions: ""
      });
      
      // Add the exercise immediately by passing the full object
      onAddExercise(exercise);
      onClose();
    },
    onError: (error: any) => {
      console.error("Exercise creation error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to create custom exercise. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Deduplicate and filter exercises by search query, category, and muscle group
  const allExercises = [...availableExercises, ...customExercises];
  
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
    
    const matchesCategory = categoryFilter === "all" || exercise.category === categoryFilter;
    
    const matchesMuscleGroup = muscleGroupFilter === "all" || 
      exercise.muscleGroups.some(mg => 
        mg.toLowerCase() === muscleGroupFilter.toLowerCase()
      );
    
    return matchesSearch && matchesCategory && matchesMuscleGroup;
  });

  const handleCreateExercise = () => {
    if (!newExercise.name || !newExercise.category || newExercise.muscleGroups.length === 0) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields (name, category, and muscle groups).",
        variant: "destructive",
      });
      return;
    }

    createExerciseMutation.mutate(newExercise);
  };

  const handleMuscleGroupToggle = (muscleGroup: string) => {
    setNewExercise(prev => ({
      ...prev,
      muscleGroups: prev.muscleGroups.includes(muscleGroup)
        ? prev.muscleGroups.filter(mg => mg !== muscleGroup)
        : [...prev.muscleGroups, muscleGroup]
    }));
  };

  const muscleGroupOptions = [
    "chest", "back", "shoulders", "biceps", "triceps", "forearms",
    "quadriceps", "hamstrings", "glutes", "calves", "core", "full body",
    "flexibility", "mobility", "recovery"
  ];

  // PR Indicator Component for AddExerciseModal
  function PRIndicator({ exerciseName }: { exerciseName: string }) {
    const { data: pr, isLoading } = useQuery({
      queryKey: ["/api/personal-records", user?.id, exerciseName],
      queryFn: async () => {
        if (!user?.id || !exerciseName) return null;
        const response = await fetch(`/api/personal-records/${user.id}/${encodeURIComponent(exerciseName)}`);
        if (!response.ok) return null;
        return response.json();
      },
      enabled: !!user?.id && !!exerciseName,
    });

    if (isLoading || !pr || !pr.weight) return null;

    return (
      <div className="flex items-center space-x-1 text-xs text-yellow-500">
        <Trophy className="w-3 h-3" />
        <span className="font-medium">{pr.weight} lbs</span>
      </div>
    );
  }

  // Check if filters are active
  const hasActiveFilters = searchQuery || categoryFilter !== "all" || muscleGroupFilter !== "all";

  const clearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setMuscleGroupFilter("all");
  };

  // Map category to display type
  const getCategoryDisplay = (category: string) => {
    switch (category) {
      case 'weightlifting': return 'weights';
      case 'cardio': return 'cardio';
      case 'functional': return 'weights';
      case 'stretch-recovery': return 'stretch';
      default: return category;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-gradient-to-br from-slate-900 to-slate-800 border border-white/20 max-h-[85vh] w-full max-w-md flex flex-col overflow-hidden">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="text-white flex items-center gap-2">
            <Filter className="w-5 h-5 text-cyan-400" />
            Add Exercise
          </DialogTitle>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex flex-col flex-1 overflow-hidden">
          <TabsList className="grid w-full grid-cols-2 flex-shrink-0 bg-white/10">
            <TabsTrigger value="search" className="data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-400 text-white/70">Search Exercises</TabsTrigger>
            <TabsTrigger value="create" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-400 text-white/70">Create Custom</TabsTrigger>
          </TabsList>
          
          <TabsContent value="search" className="space-y-3 flex-1 overflow-hidden mt-4 flex flex-col">
            {/* Search Input */}
            <div className="relative flex-shrink-0">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                data-testid="input-exercise-search"
                placeholder="Search exercises..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-white/40"
              />
            </div>
            
            {/* Filters - Compact Grid Layout */}
            <div className="grid grid-cols-2 gap-2 flex-shrink-0">
              <Select value={muscleGroupFilter} onValueChange={setMuscleGroupFilter}>
                <SelectTrigger className="bg-white/10 border-white/20 text-white text-xs h-9" data-testid="select-muscle-group">
                  <SelectValue placeholder="All Muscles" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-white/20">
                  <SelectItem value="all" className="text-white hover:bg-white/10">All Muscles</SelectItem>
                  <SelectItem value="chest" className="text-white hover:bg-white/10">Chest</SelectItem>
                  <SelectItem value="back" className="text-white hover:bg-white/10">Back</SelectItem>
                  <SelectItem value="shoulders" className="text-white hover:bg-white/10">Shoulders</SelectItem>
                  <SelectItem value="biceps" className="text-white hover:bg-white/10">Biceps</SelectItem>
                  <SelectItem value="triceps" className="text-white hover:bg-white/10">Triceps</SelectItem>
                  <SelectItem value="forearms" className="text-white hover:bg-white/10">Forearms</SelectItem>
                  <SelectItem value="quadriceps" className="text-white hover:bg-white/10">Quadriceps</SelectItem>
                  <SelectItem value="hamstrings" className="text-white hover:bg-white/10">Hamstrings</SelectItem>
                  <SelectItem value="glutes" className="text-white hover:bg-white/10">Glutes</SelectItem>
                  <SelectItem value="calves" className="text-white hover:bg-white/10">Calves</SelectItem>
                  <SelectItem value="core" className="text-white hover:bg-white/10">Core</SelectItem>
                  <SelectItem value="full body" className="text-white hover:bg-white/10">Full Body</SelectItem>
                  <SelectItem value="flexibility" className="text-white hover:bg-white/10">Flexibility</SelectItem>
                  <SelectItem value="mobility" className="text-white hover:bg-white/10">Mobility</SelectItem>
                  <SelectItem value="recovery" className="text-white hover:bg-white/10">Recovery</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="bg-white/10 border-white/20 text-white text-xs h-9" data-testid="select-category">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-white/20">
                  <SelectItem value="all" className="text-white hover:bg-white/10">All Types</SelectItem>
                  <SelectItem value="weightlifting" className="text-white hover:bg-white/10">Weightlifting</SelectItem>
                  <SelectItem value="cardio" className="text-white hover:bg-white/10">Cardio</SelectItem>
                  <SelectItem value="functional" className="text-white hover:bg-white/10">Functional</SelectItem>
                  <SelectItem value="stretch-recovery" className="text-white hover:bg-white/10">Stretch & Recovery</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* Filter Status & Clear */}
            {hasActiveFilters && (
              <div className="flex items-center justify-between flex-shrink-0">
                <span className="text-xs text-white/50">
                  {filteredExercises.length} exercises found
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="text-xs text-cyan-400 hover:text-cyan-300 h-6 px-2"
                  data-testid="btn-clear-filters"
                >
                  Clear filters
                </Button>
              </div>
            )}
            
            {/* Exercise List */}
            <div className="space-y-1.5 overflow-y-auto flex-1 pr-1">
              {filteredExercises.length === 0 ? (
                <div className="text-center text-white/50 py-8">
                  {searchQuery ? "No exercises found matching your search." : "No exercises available."}
                </div>
              ) : (
                filteredExercises.slice(0, 50).map((exercise) => (
                  <button
                    key={exercise.id}
                    onClick={() => {
                      onAddExercise(exercise.id);
                      onClose();
                    }}
                    className="w-full text-left p-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-cyan-500/30 transition-colors"
                    data-testid={`btn-add-exercise-${exercise.id}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-white font-medium">{exercise.name}</span>
                        <PRIndicator exerciseName={exercise.name} />
                      </div>
                      <Badge variant="outline" className="text-[10px] border-white/20 text-white/60 capitalize">
                        {getCategoryDisplay(exercise.category)}
                      </Badge>
                    </div>
                    <div className="flex gap-1 mt-1.5 flex-wrap">
                      {exercise.muscleGroups.slice(0, 3).map(mg => (
                        <span key={mg} className="text-[9px] text-cyan-400/70 bg-cyan-500/10 px-1.5 py-0.5 rounded capitalize">
                          {mg}
                        </span>
                      ))}
                      {exercise.userId && (
                        <span className="text-[9px] text-purple-400/70 bg-purple-500/10 px-1.5 py-0.5 rounded">
                          Custom
                        </span>
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>
          </TabsContent>
          
          <TabsContent value="create" className="space-y-4 flex-1 overflow-y-auto mt-4">
            <div className="space-y-4 pr-2">
              {/* Exercise Name */}
              <div className="space-y-2">
                <Label htmlFor="exercise-name" className="text-white/80 text-sm">Exercise Name *</Label>
                <Input
                  id="exercise-name"
                  placeholder="e.g., My Custom Push-up"
                  value={newExercise.name}
                  onChange={(e) => setNewExercise(prev => ({ ...prev, name: e.target.value }))}
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40"
                />
              </div>
              
              {/* Category */}
              <div className="space-y-2">
                <Label htmlFor="exercise-category" className="text-white/80 text-sm">Category *</Label>
                <Select value={newExercise.category} onValueChange={(value) => setNewExercise(prev => ({ ...prev, category: value }))}>
                  <SelectTrigger className="bg-white/10 border-white/20 text-white">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-white/20">
                    <SelectItem value="weightlifting" className="text-white hover:bg-white/10">Weightlifting</SelectItem>
                    <SelectItem value="cardio" className="text-white hover:bg-white/10">Cardio</SelectItem>
                    <SelectItem value="functional" className="text-white hover:bg-white/10">Functional</SelectItem>
                    <SelectItem value="stretch-recovery" className="text-white hover:bg-white/10">Stretch & Recovery</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {/* Muscle Groups */}
              <div className="space-y-2">
                <Label className="text-white/80 text-sm">Muscle Groups * (select one or more)</Label>
                <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
                  {muscleGroupOptions.map((muscleGroup) => (
                    <Button
                      key={muscleGroup}
                      type="button"
                      size="sm"
                      variant="outline"
                      className={`text-xs capitalize ${
                        newExercise.muscleGroups.includes(muscleGroup) 
                          ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-400" 
                          : "bg-white/5 border-white/20 text-white/70 hover:bg-white/10"
                      }`}
                      onClick={() => handleMuscleGroupToggle(muscleGroup)}
                    >
                      {muscleGroup}
                    </Button>
                  ))}
                </div>
              </div>
              
              {/* Equipment (Optional) */}
              <div className="space-y-2">
                <Label htmlFor="exercise-equipment" className="text-white/80 text-sm">Equipment</Label>
                <Input
                  id="exercise-equipment"
                  placeholder="e.g., Dumbbells, Barbell, None"
                  value={newExercise.equipment}
                  onChange={(e) => setNewExercise(prev => ({ ...prev, equipment: e.target.value }))}
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40"
                />
              </div>
              
              {/* Instructions (Optional) */}
              <div className="space-y-2">
                <Label htmlFor="exercise-instructions" className="text-white/80 text-sm">Instructions</Label>
                <Textarea
                  id="exercise-instructions"
                  placeholder="Brief description of how to perform this exercise..."
                  value={newExercise.instructions}
                  onChange={(e) => setNewExercise(prev => ({ ...prev, instructions: e.target.value }))}
                  className="bg-white/10 border-white/20 text-white placeholder:text-white/40 h-20 text-xs"
                />
              </div>
            </div>
            
            {/* Create Button */}
            <Button
              onClick={handleCreateExercise}
              disabled={createExerciseMutation.isPending || !newExercise.name || !newExercise.category || newExercise.muscleGroups.length === 0}
              className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white shadow-lg shadow-purple-500/30"
            >
              {createExerciseMutation.isPending ? (
                <>
                  <Dumbbell className="w-4 h-4 mr-2 animate-pulse" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Exercise
                </>
              )}
            </Button>
          </TabsContent>
        </Tabs>
        
        <Button 
          onClick={onClose}
          variant="outline"
          className="w-full mt-4 flex-shrink-0 border-white/20 text-white hover:bg-white/10"
        >
          Cancel
        </Button>
      </DialogContent>
    </Dialog>
  );
}