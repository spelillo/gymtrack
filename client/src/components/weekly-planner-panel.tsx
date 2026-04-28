import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Calendar, CheckCircle2, Circle, Plus, Dumbbell, Moon, ChevronLeft, ChevronRight, Play, X, Search, Filter } from "lucide-react";
import type { Exercise } from "@shared/schema";

interface WeeklyPlannerPanelProps {
  userId: string;
  onStartDayWorkout?: (exercises: any[]) => void;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function getWeekStartDate(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  d.setDate(d.getDate() - day);
  return d.toISOString().split('T')[0];
}

function formatDateForDay(weekStart: string, dayOfWeek: number): string {
  const d = new Date(weekStart);
  d.setDate(d.getDate() + dayOfWeek);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export default function WeeklyPlannerPanel({ userId, onStartDayWorkout }: WeeklyPlannerPanelProps) {
  const { toast } = useToast();
  const today = new Date();
  const todayDayOfWeek = today.getDay();
  const [currentWeekStart, setCurrentWeekStart] = useState(getWeekStartDate(today));
  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [showExerciseDialog, setShowExerciseDialog] = useState(false);
  const [selectedDayExercises, setSelectedDayExercises] = useState<any[]>([]);
  const [dayTitle, setDayTitle] = useState("");
  const [isRestDay, setIsRestDay] = useState(false);
  
  // Exercise filter state
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [muscleGroupFilter, setMuscleGroupFilter] = useState("all");
  const [exerciseTypeFilter, setExerciseTypeFilter] = useState("all");

  const { data: plan, isLoading } = useQuery({
    queryKey: ["/api/weekly-plans", userId, currentWeekStart],
    queryFn: async () => {
      const res = await fetch(`/api/weekly-plans?userId=${userId}&weekStartDate=${currentWeekStart}`);
      if (!res.ok) throw new Error('Failed to fetch weekly plan');
      return res.json();
    },
    enabled: !!userId,
  });

  const { data: completions = [] } = useQuery({
    queryKey: ["/api/weekly-plans", plan?.id, "completions", currentWeekStart],
    queryFn: async () => {
      const res = await fetch(`/api/weekly-plans/${plan?.id}/completions?userId=${userId}&weekStartDate=${currentWeekStart}`);
      if (!res.ok) throw new Error('Failed to fetch completions');
      return res.json();
    },
    enabled: !!plan?.id && !!userId,
  });

  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
    queryFn: () => fetch('/api/exercises').then(res => res.json()),
  });

  // Get unique muscle groups and exercise types from exercises
  const muscleGroups = useMemo(() => {
    const groups = new Set<string>();
    exercises.forEach(ex => {
      if (ex.muscleGroups && Array.isArray(ex.muscleGroups)) {
        ex.muscleGroups.forEach(mg => groups.add(mg));
      }
    });
    return Array.from(groups).sort();
  }, [exercises]);

  const exerciseTypes = useMemo(() => {
    const types = new Set<string>();
    exercises.forEach(ex => {
      if (ex.exerciseType) types.add(ex.exerciseType);
      if (ex.category) types.add(ex.category);
    });
    return Array.from(types).sort();
  }, [exercises]);

  // Filter exercises based on search and filters
  const filteredExercises = useMemo(() => {
    return exercises.filter(ex => {
      // Search filter
      if (exerciseSearch && !ex.name.toLowerCase().includes(exerciseSearch.toLowerCase())) {
        return false;
      }
      // Muscle group filter
      if (muscleGroupFilter !== "all") {
        if (!ex.muscleGroups || !ex.muscleGroups.includes(muscleGroupFilter)) {
          return false;
        }
      }
      // Exercise type filter
      if (exerciseTypeFilter !== "all") {
        if (ex.exerciseType !== exerciseTypeFilter && ex.category !== exerciseTypeFilter) {
          return false;
        }
      }
      return true;
    });
  }, [exercises, exerciseSearch, muscleGroupFilter, exerciseTypeFilter]);

  const updateDayMutation = useMutation({
    mutationFn: async ({ dayOfWeek, title, isRestDay, exercises }: any) => {
      return apiRequest("PUT", `/api/weekly-plans/${plan.id}/days/${dayOfWeek}`, {
        title,
        isRestDay,
        exercises,
        weekStartDate: currentWeekStart
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weekly-plans", userId, currentWeekStart] });
      setEditingDay(null);
      setShowExerciseDialog(false);
      toast({ title: "Day updated!" });
    },
  });

  const markCompleteMutation = useMutation({
    mutationFn: async ({ dayOfWeek }: { dayOfWeek: number }) => {
      return apiRequest("POST", `/api/weekly-plans/${plan.id}/completions`, {
        userId,
        weekStartDate: currentWeekStart,
        dayOfWeek
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weekly-plans", plan?.id, "completions", currentWeekStart] });
      toast({ title: "Day marked complete!" });
    },
  });

  const unmarkCompleteMutation = useMutation({
    mutationFn: async ({ dayOfWeek }: { dayOfWeek: number }) => {
      return apiRequest("DELETE", `/api/weekly-plans/${plan.id}/completions`, {
        userId,
        weekStartDate: currentWeekStart,
        dayOfWeek
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/weekly-plans", plan?.id, "completions", currentWeekStart] });
      toast({ title: "Completion removed" });
    },
  });

  const getDayData = (dayOfWeek: number) => {
    if (!plan?.days) return null;
    return plan.days.find((d: any) => d.dayOfWeek === dayOfWeek);
  };

  const isDayComplete = (dayOfWeek: number) => {
    return completions.some((c: any) => c.dayOfWeek === dayOfWeek);
  };

  const handleEditDay = (dayOfWeek: number) => {
    const dayData = getDayData(dayOfWeek);
    setEditingDay(dayOfWeek);
    setDayTitle(dayData?.title || "");
    setIsRestDay(dayData?.isRestDay || false);
    setSelectedDayExercises(dayData?.exercises || []);
    setShowExerciseDialog(true);
  };

  const handleSaveDay = () => {
    if (editingDay === null) return;
    updateDayMutation.mutate({
      dayOfWeek: editingDay,
      title: dayTitle,
      isRestDay,
      exercises: isRestDay ? [] : selectedDayExercises
    });
  };

  const addExerciseToDay = (exercise: Exercise) => {
    const newExercise = {
      exerciseId: exercise.id,
      name: exercise.name,
      exerciseType: exercise.exerciseType || 'weights',
      sets: [{ setNumber: 1, reps: 10, weight: 0, completed: false }]
    };
    setSelectedDayExercises([...selectedDayExercises, newExercise]);
  };

  const removeExerciseFromDay = (index: number) => {
    setSelectedDayExercises(selectedDayExercises.filter((_, i) => i !== index));
  };

  const goToPreviousWeek = () => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() - 7);
    setCurrentWeekStart(d.toISOString().split('T')[0]);
  };

  const goToNextWeek = () => {
    const d = new Date(currentWeekStart);
    d.setDate(d.getDate() + 7);
    setCurrentWeekStart(d.toISOString().split('T')[0]);
  };

  const isCurrentWeek = currentWeekStart === getWeekStartDate(today);

  const handleToggleComplete = (dayOfWeek: number) => {
    if (isDayComplete(dayOfWeek)) {
      unmarkCompleteMutation.mutate({ dayOfWeek });
    } else {
      markCompleteMutation.mutate({ dayOfWeek });
    }
  };

  const handleStartWorkout = (dayOfWeek: number) => {
    const dayData = getDayData(dayOfWeek);
    if (dayData?.exercises && dayData.exercises.length > 0 && onStartDayWorkout) {
      onStartDayWorkout(dayData.exercises);
    }
  };

  const completedDays = completions.length;
  const plannedDays = plan?.days?.filter((d: any) => !d.isRestDay && d.exercises?.length > 0).length || 0;

  if (isLoading) {
    return (
      <Card className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 border border-white/10 backdrop-blur-xl shadow-xl rounded-2xl">
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-6 bg-white/10 rounded w-1/3"></div>
            <div className="grid grid-cols-7 gap-2">
              {[...Array(7)].map((_, i) => (
                <div key={i} className="h-24 bg-white/5 rounded-xl"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="bg-gradient-to-br from-slate-900/90 to-slate-800/90 border border-white/10 backdrop-blur-xl shadow-xl rounded-2xl overflow-hidden" data-testid="weekly-planner-panel">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-cyan-400" />
              Weekly Plan
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={goToPreviousWeek}
                className="text-white/70 hover:text-white hover:bg-white/10"
                data-testid="btn-previous-week"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-white/70 min-w-[120px] text-center">
                {formatDateForDay(currentWeekStart, 0)} - {formatDateForDay(currentWeekStart, 6)}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={goToNextWeek}
                className="text-white/70 hover:text-white hover:bg-white/10"
                data-testid="btn-next-week"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
          {isCurrentWeek && (
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="outline" className="bg-cyan-500/20 border-cyan-500/50 text-cyan-300">
                {completedDays}/{plannedDays || 7} days
              </Badge>
            </div>
          )}
        </CardHeader>
        <CardContent className="p-4 pt-2">
          <div className="grid grid-cols-7 gap-1.5">
            {DAY_NAMES.map((dayName, dayIndex) => {
              const dayData = getDayData(dayIndex);
              const isComplete = isDayComplete(dayIndex);
              const isToday = isCurrentWeek && dayIndex === todayDayOfWeek;
              const hasExercises = dayData?.exercises?.length > 0;
              const isRest = dayData?.isRestDay;

              return (
                <div
                  key={dayIndex}
                  className={`relative rounded-xl p-2 transition-all duration-200 cursor-pointer group
                    ${isToday 
                      ? 'bg-gradient-to-br from-cyan-500/30 to-blue-500/30 border-2 border-cyan-400/50 shadow-lg shadow-cyan-500/20' 
                      : 'bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20'
                    }
                    ${isComplete ? 'ring-2 ring-green-500/50' : ''}
                  `}
                  onClick={() => handleEditDay(dayIndex)}
                  data-testid={`day-card-${dayIndex}`}
                >
                  <div className="flex flex-col items-center space-y-1">
                    <span className={`text-[10px] font-medium ${isToday ? 'text-cyan-300' : 'text-white/50'}`}>
                      {SHORT_DAY_NAMES[dayIndex]}
                    </span>
                    <span className={`text-sm font-bold ${isToday ? 'text-white' : 'text-white/80'}`}>
                      {formatDateForDay(currentWeekStart, dayIndex).split('/')[1]}
                    </span>
                    
                    <div className="w-full min-h-[40px] flex flex-col items-center justify-center">
                      {isRest ? (
                        <Moon className="w-4 h-4 text-purple-400" />
                      ) : hasExercises ? (
                        <div className="flex flex-col items-center">
                          <Dumbbell className="w-4 h-4 text-cyan-400 mb-1" />
                          <span className="text-[9px] text-white/50 text-center line-clamp-1">
                            {dayData.title || `${dayData.exercises.length} exercises`}
                          </span>
                        </div>
                      ) : (
                        <Plus className="w-4 h-4 text-white/30 group-hover:text-white/60 transition-colors" />
                      )}
                    </div>

                    {(hasExercises || isRest) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleComplete(dayIndex);
                        }}
                        className="mt-1"
                        data-testid={`toggle-complete-${dayIndex}`}
                      >
                        {isComplete ? (
                          <CheckCircle2 className="w-5 h-5 text-green-400" />
                        ) : (
                          <Circle className="w-5 h-5 text-white/30 hover:text-white/60" />
                        )}
                      </button>
                    )}
                  </div>

                  {isToday && (
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-cyan-400 rounded-full animate-pulse" />
                  )}
                </div>
              );
            })}
          </div>

          {isCurrentWeek && (
            <div className="mt-4 p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium text-white">
                    Today: {DAY_NAMES[todayDayOfWeek]}
                  </h4>
                  <p className="text-xs text-white/50 mt-0.5">
                    {getDayData(todayDayOfWeek)?.title || 
                     (getDayData(todayDayOfWeek)?.isRestDay ? "Rest Day" : 
                      getDayData(todayDayOfWeek)?.exercises?.length 
                        ? `${getDayData(todayDayOfWeek).exercises.length} exercises planned`
                        : "No workout planned")}
                  </p>
                </div>
                {getDayData(todayDayOfWeek)?.exercises?.length > 0 && !getDayData(todayDayOfWeek)?.isRestDay && (
                  <Button
                    size="sm"
                    onClick={() => handleStartWorkout(todayDayOfWeek)}
                    className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white shadow-lg shadow-cyan-500/30"
                    data-testid="btn-start-today-workout"
                  >
                    <Play className="w-4 h-4 mr-1" />
                    Start
                  </Button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showExerciseDialog} onOpenChange={setShowExerciseDialog}>
        <DialogContent className="bg-gradient-to-br from-slate-900 to-slate-800 border border-white/20 text-white max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold flex items-center gap-2">
              <Calendar className="w-5 h-5 text-cyan-400" />
              {editingDay !== null ? DAY_NAMES[editingDay] : "Edit Day"}
            </DialogTitle>
            <DialogDescription className="text-white/60">
              Plan your workout for this day or mark it as a rest day.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div>
              <label className="text-sm text-white/70 mb-1 block">Day Title (optional)</label>
              <Input
                value={dayTitle}
                onChange={(e) => setDayTitle(e.target.value)}
                placeholder="e.g., Push Day, Leg Day, Cardio..."
                className="bg-white/10 border-white/20 text-white placeholder:text-white/40"
                data-testid="input-day-title"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="rest-day"
                checked={isRestDay}
                onCheckedChange={(checked) => setIsRestDay(checked === true)}
                className="border-white/30 data-[state=checked]:bg-purple-500"
                data-testid="checkbox-rest-day"
              />
              <label htmlFor="rest-day" className="text-sm text-white/70 flex items-center gap-2">
                <Moon className="w-4 h-4 text-purple-400" />
                Rest Day
              </label>
            </div>

            {!isRestDay && (
              <>
                <div className="border-t border-white/10 pt-4">
                  <h4 className="text-sm font-medium text-white mb-2">Exercises</h4>
                  
                  {selectedDayExercises.length === 0 ? (
                    <p className="text-sm text-white/50 text-center py-4">
                      No exercises added yet. Add some below.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[200px] overflow-y-auto">
                      {selectedDayExercises.map((ex, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2 rounded-lg bg-white/5 border border-white/10"
                        >
                          <div className="flex items-center gap-2">
                            <Dumbbell className="w-4 h-4 text-cyan-400" />
                            <span className="text-sm text-white">{ex.name}</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeExerciseFromDay(idx)}
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/20 h-7 w-7 p-0"
                            data-testid={`btn-remove-exercise-${idx}`}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-white/10 pt-4">
                  <h4 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                    <Filter className="w-4 h-4 text-cyan-400" />
                    Add Exercise
                  </h4>
                  
                  <div className="space-y-3 mb-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                      <Input
                        value={exerciseSearch}
                        onChange={(e) => setExerciseSearch(e.target.value)}
                        placeholder="Search exercises..."
                        className="bg-white/10 border-white/20 text-white placeholder:text-white/40 pl-9"
                        data-testid="input-exercise-search"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={muscleGroupFilter} onValueChange={setMuscleGroupFilter}>
                        <SelectTrigger className="bg-white/10 border-white/20 text-white text-xs h-9" data-testid="select-muscle-group">
                          <SelectValue placeholder="Muscle Group" />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-800 border-white/20">
                          <SelectItem value="all" className="text-white hover:bg-white/10">All Muscles</SelectItem>
                          {muscleGroups.map(mg => (
                            <SelectItem key={mg} value={mg} className="text-white hover:bg-white/10">
                              {mg}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      
                      <Select value={exerciseTypeFilter} onValueChange={setExerciseTypeFilter}>
                        <SelectTrigger className="bg-white/10 border-white/20 text-white text-xs h-9" data-testid="select-exercise-type">
                          <SelectValue placeholder="Type" />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-800 border-white/20">
                          <SelectItem value="all" className="text-white hover:bg-white/10">All Types</SelectItem>
                          {exerciseTypes.map(type => (
                            <SelectItem key={type} value={type} className="text-white hover:bg-white/10 capitalize">
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    {(exerciseSearch || muscleGroupFilter !== "all" || exerciseTypeFilter !== "all") && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-white/50">
                          {filteredExercises.length} exercises found
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setExerciseSearch("");
                            setMuscleGroupFilter("all");
                            setExerciseTypeFilter("all");
                          }}
                          className="text-xs text-cyan-400 hover:text-cyan-300 h-6 px-2"
                          data-testid="btn-clear-filters"
                        >
                          Clear filters
                        </Button>
                      </div>
                    )}
                  </div>
                  
                  <div className="max-h-[180px] overflow-y-auto space-y-1">
                    {filteredExercises.length === 0 ? (
                      <p className="text-sm text-white/50 text-center py-4">
                        No exercises match your filters.
                      </p>
                    ) : (
                      filteredExercises.slice(0, 50).map((exercise) => (
                        <button
                          key={exercise.id}
                          onClick={() => addExerciseToDay(exercise)}
                          className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-cyan-500/30 transition-colors"
                          data-testid={`btn-add-exercise-${exercise.id}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-white/80 hover:text-white">{exercise.name}</span>
                            <Badge variant="outline" className="text-[10px] border-white/20 text-white/50">
                              {exercise.exerciseType || exercise.category}
                            </Badge>
                          </div>
                          {exercise.muscleGroups && exercise.muscleGroups.length > 0 && (
                            <div className="flex gap-1 mt-1 flex-wrap">
                              {exercise.muscleGroups.slice(0, 3).map(mg => (
                                <span key={mg} className="text-[9px] text-cyan-400/70 bg-cyan-500/10 px-1.5 py-0.5 rounded">
                                  {mg}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t border-white/10">
              <Button
                variant="outline"
                onClick={() => setShowExerciseDialog(false)}
                className="border-white/20 text-white hover:bg-white/10"
                data-testid="btn-cancel-edit"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveDay}
                disabled={updateDayMutation.isPending}
                className="bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white"
                data-testid="btn-save-day"
              >
                {updateDayMutation.isPending ? "Saving..." : "Save Day"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}