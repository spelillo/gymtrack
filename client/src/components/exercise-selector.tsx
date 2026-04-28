import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Plus, X, Check } from "lucide-react";
import { Exercise } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";

interface ExerciseSelectorProps {
  goalId: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function ExerciseSelector({ goalId, isOpen, onClose }: ExerciseSelectorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState<string>("all");

  // Fetch all exercises
  const { data: allExercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  // Fetch currently selected exercises for this goal
  const { data: goalExercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/goals", goalId, "exercises"],
    queryFn: () => fetch(`/api/goals/${goalId}/exercises`).then(res => res.json()),
    enabled: !!goalId && isOpen,
  });

  // Add exercise to goal mutation
  const addExerciseMutation = useMutation({
    mutationFn: (exerciseId: string) => 
      apiRequest("POST", `/api/goals/${goalId}/exercises`, { exerciseId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals", goalId, "exercises"] });
    }
  });

  // Remove exercise from goal mutation
  const removeExerciseMutation = useMutation({
    mutationFn: (exerciseId: string) => 
      apiRequest("DELETE", `/api/goals/${goalId}/exercises/${exerciseId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/goals", goalId, "exercises"] });
    }
  });

  // Filter exercises based on search and filters
  const filteredExercises = allExercises.filter(exercise => {
    const searchLower = searchTerm.toLowerCase().trim();
    const exerciseNameLower = exercise.name.toLowerCase();
    
    // Improved search prioritizing exact and name matches
    const matchesSearch = searchTerm === "" || 
      // Exact match (highest priority)
      exerciseNameLower === searchLower ||
      // Name starts with search query
      exerciseNameLower.startsWith(searchLower) ||
      // Name contains search query
      exerciseNameLower.includes(searchLower) ||
      // Muscle group exact match
      (exercise.muscleGroups && exercise.muscleGroups.some(mg => mg.toLowerCase() === searchLower)) ||
      // Muscle group partial match
      (exercise.muscleGroups && exercise.muscleGroups.some(mg => {
        const mgLower = mg.toLowerCase();
        return mgLower.includes(searchLower) || searchLower.includes(mgLower);
      })) ||
      // Category match
      exercise.category.toLowerCase() === searchLower;
    
    const matchesCategory = selectedCategory === "all" || exercise.category === selectedCategory;
    const matchesMuscleGroup = selectedMuscleGroup === "all" || 
      (exercise.muscleGroups && exercise.muscleGroups.some(mg => 
        mg.toLowerCase() === selectedMuscleGroup.toLowerCase()
      ));
    
    return matchesSearch && matchesCategory && matchesMuscleGroup;
  });

  // Get unique categories and muscle groups for filters
  const categories = [...new Set(allExercises.map(e => e.category).filter(Boolean))];
  const muscleGroups = [...new Set(allExercises.flatMap(e => e.muscleGroups || []))];

  // Check if exercise is already selected
  const isExerciseSelected = (exerciseId: string) => {
    return goalExercises.some(ex => ex.id === exerciseId);
  };

  const handleToggleExercise = (exerciseId: string) => {
    if (isExerciseSelected(exerciseId)) {
      removeExerciseMutation.mutate(exerciseId);
    } else {
      addExerciseMutation.mutate(exerciseId);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl h-[80vh] mx-auto my-4 overflow-hidden">
        <DialogHeader>
          <DialogTitle>Select Supporting Exercises</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col h-full">
          {/* Search and Filters */}
          <div className="space-y-4 pb-4 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                data-testid="input-exercise-search"
                placeholder="Search exercises..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="flex gap-4">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(category => (
                    <SelectItem key={category} value={category}>
                      {category.charAt(0).toUpperCase() + category.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedMuscleGroup} onValueChange={setSelectedMuscleGroup}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Muscle Group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Muscle Groups</SelectItem>
                  {muscleGroups.map(muscleGroup => (
                    <SelectItem key={muscleGroup} value={muscleGroup}>
                      {muscleGroup}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Selected exercises count */}
            {goalExercises.length > 0 && (
              <div className="text-sm text-muted-foreground">
                {goalExercises.length} exercise{goalExercises.length !== 1 ? 's' : ''} selected
              </div>
            )}
          </div>

          {/* Exercise List */}
          <ScrollArea className="flex-1 mt-4">
            <div className="grid gap-2">
              {filteredExercises.map(exercise => {
                const isSelected = isExerciseSelected(exercise.id);
                
                return (
                  <Card 
                    key={exercise.id} 
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary/10 border-primary' : 'hover:bg-muted/50'
                    }`}
                    onClick={() => handleToggleExercise(exercise.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium text-foreground">{exercise.name}</h4>
                            {isSelected && (
                              <Check className="w-4 h-4 text-primary" />
                            )}
                          </div>
                          
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="secondary">{exercise.category}</Badge>
                            {exercise.difficulty && (
                              <Badge variant="outline">{exercise.difficulty}</Badge>
                            )}
                          </div>

                          {exercise.muscleGroups && exercise.muscleGroups.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-2">
                              {exercise.muscleGroups.map(muscle => (
                                <Badge key={muscle} variant="outline" className="text-xs">
                                  {muscle}
                                </Badge>
                              ))}
                            </div>
                          )}

                          {exercise.equipment && Array.isArray(exercise.equipment) && exercise.equipment.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              Equipment: {exercise.equipment.join(", ")}
                            </p>
                          )}
                        </div>

                        <Button
                          size="sm"
                          variant={isSelected ? "default" : "outline"}
                          disabled={addExerciseMutation.isPending || removeExerciseMutation.isPending}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleExercise(exercise.id);
                          }}
                        >
                          {isSelected ? (
                            <X className="w-4 h-4" />
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </ScrollArea>

          {/* Footer */}
          <div className="flex justify-end pt-4 border-t">
            <Button onClick={onClose}>
              Done ({goalExercises.length} selected)
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}