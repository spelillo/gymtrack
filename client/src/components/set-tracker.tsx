import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Minus, Plus, ChevronDown, ChevronUp, Check, Trophy } from "lucide-react";

interface WorkoutSet {
  setNumber: number;
  reps?: number; // Optional for cardio exercises
  weight?: number; // For weight exercises
  duration?: number; // For cardio and stretch exercises in seconds
  distance?: number; // For cardio exercises in miles
  restTime?: number;
  completed: boolean;
}

interface SetTrackerProps {
  exerciseName: string;
  sets: WorkoutSet[];
  currentSetIndex: number;
  exerciseType?: string; // 'weights', 'cardio', 'stretch' - determines tracking fields
  previousBest?: { weight: number; reps: number; duration?: number };
  onSetComplete: (setData: { reps?: number; weight?: number; duration?: number; distance?: number }) => void;
  onSetUpdate: (setIndex: number, setData: Partial<WorkoutSet>) => void;
  workoutSessionId?: string; // For updating PRs
}

export default function SetTracker({ 
  exerciseName, 
  sets, 
  currentSetIndex, 
  exerciseType = 'weightlifting',
  previousBest,
  onSetComplete,
  onSetUpdate,
  workoutSessionId
}: SetTrackerProps) {
  const currentSet = sets[currentSetIndex];
  
  // Determine exercise type for proper UI display
  const isCardio = exerciseType === 'cardio';
  const isStretch = exerciseType === 'stretch';
  const isWeights = exerciseType === 'weights' || (!isCardio && !isStretch); // Default to weights if not specified
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [tempReps, setTempReps] = useState(currentSet?.reps || 8);
  const [tempWeight, setTempWeight] = useState(currentSet?.weight || 0);
  const [tempDuration, setTempDuration] = useState(currentSet?.duration || 300); // Default 5 minutes for cardio
  const [tempDistance, setTempDistance] = useState(currentSet?.distance || 1.0); // Default 1 mile for cardio
  const [expandedSets, setExpandedSets] = useState(new globalThis.Set<number>());
  const [showPRCongrats, setShowPRCongrats] = useState(false);
  const [newPR, setNewPR] = useState<{ weight: number; reps: number } | null>(null);
  const [prNotificationShownForWeight, setPrNotificationShownForWeight] = useState<globalThis.Set<number>>(new globalThis.Set());

  // Get user profile for bodyweight
  const { data: userProfile } = useQuery<{ weight?: number }>({
    queryKey: ["/api/users", user?.id],
    enabled: !!user?.id,
  });

  // Get current PR for this exercise
  const { data: currentPR } = useQuery({
    queryKey: ["/api/personal-records", user?.id, exerciseName],
    queryFn: async () => {
      if (!user?.id || !exerciseName) return null;
      const response = await fetch(`/api/personal-records/${user.id}/${encodeURIComponent(exerciseName)}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!user?.id && !!exerciseName,
  });

  // Mutation for creating/updating PR
  const createPRMutation = useMutation({
    mutationFn: async (prData: any) => {
      const response = await fetch('/api/workout-sessions/personal-record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prData),
      });
      if (!response.ok) throw new Error('Failed to update PR');
      return response.json();
    },
    onSuccess: () => {
      // Invalidate both general and specific PR queries
      queryClient.invalidateQueries({ queryKey: ["/api/personal-records"] });
      queryClient.invalidateQueries({ queryKey: ["/api/personal-records", user?.id, exerciseName] });
    },
  });

  // Update temp values when current set changes
  useEffect(() => {
    if (currentSet) {
      // Find the most recently completed set to use as defaults
      const completedSets = sets.filter(set => set.completed);
      const lastCompletedSet = completedSets[completedSets.length - 1];
      
      // If we have a recently completed set, use its values, otherwise use current set's values
      if (lastCompletedSet && currentSet.setNumber > lastCompletedSet.setNumber) {
        // Use values from the last completed set
        setTempReps(lastCompletedSet.reps || 8);
        setTempWeight(lastCompletedSet.weight || 0);
        setTempDuration(lastCompletedSet.duration || 300);
        setTempDistance(lastCompletedSet.distance || 1.0);
      } else {
        // Use current set's values (first set or editing an existing set)
        setTempReps(currentSet.reps || 8);
        setTempWeight(currentSet.weight || 0);
        setTempDuration(currentSet.duration || 300);
        setTempDistance(currentSet.distance || 1.0);
      }
    }
  }, [currentSet?.setNumber, sets]);

  const handleComplete = () => {
    // Determine what data to save based on exercise type
    let setData: { reps?: number; weight?: number; duration?: number; distance?: number };
    
    if (isCardio) {
      // Cardio: time and distance
      setData = { duration: tempDuration, distance: tempDistance };
    } else if (isStretch) {
      // Stretch: time and reps
      setData = { duration: tempDuration, reps: tempReps };
    } else {
      // Weights: sets, reps, and weight
      setData = { reps: tempReps, weight: tempWeight };
    }

    // Check if this is a new PR (only for weight exercises)
    if (isWeights && tempWeight > 0 && user?.id && workoutSessionId) {
      // Convert to numbers and round to handle floating point precision
      const currentWeight = Number(tempWeight);
      const previousWeight = currentPR ? Number(currentPR.weight) : 0;
      
      console.log(`🔍 PR Check for ${exerciseName}:`);
      console.log(`   Current weight: ${currentWeight}lbs`);
      console.log(`   Previous PR: ${previousWeight}lbs`);
      console.log(`   Session ID: ${workoutSessionId}`);
      console.log(`   Current PR data:`, currentPR);
      
      // Skip PR detection if session ID is "new" (not a real session)
      if (workoutSessionId === "new") {
        console.log(`❌ Skipping PR check - invalid session ID "new"`);
        onSetComplete(setData);
        return;
      }
      
      // Only show PR popup and create record if:
      // 1. Weight is STRICTLY GREATER than previous PR (not equal, not less)
      // 2. We haven't already shown PR notification for this weight in this session
      // 3. Additional safeguard: ensure we have a meaningful improvement (> 0.1 lbs difference to avoid floating point issues)
      const isNewPR = currentWeight > previousWeight && (currentWeight - previousWeight) > 0.1;
      const hasNotificationBeenShown = prNotificationShownForWeight.has(currentWeight);
      
      console.log(`   Is new PR? ${isNewPR} (current > previous + 0.1: ${currentWeight} > ${previousWeight + 0.1})`);
      console.log(`   Already shown notification? ${hasNotificationBeenShown}`);
      
      if (isNewPR && !hasNotificationBeenShown) {
        console.log(`🎉 New PR detected for ${exerciseName}: ${currentWeight}lbs > ${previousWeight}lbs (improvement: +${(currentWeight - previousWeight).toFixed(1)}lbs)`);
        
        // Mark this weight as having shown PR notification
        setPrNotificationShownForWeight((prev: globalThis.Set<number>) => new globalThis.Set(prev).add(currentWeight));
        
        // Create new PR
        createPRMutation.mutate({
          userId: user.id,
          exerciseName,
          weight: currentWeight,
          reps: tempReps,
          achievedAt: new Date().toISOString(),
          workoutSessionId,
        });

        // Show congratulations popup
        setNewPR({ weight: currentWeight, reps: tempReps });
        setShowPRCongrats(true);
      } else if (isNewPR && hasNotificationBeenShown) {
        console.log(`⚠️ PR already shown for ${exerciseName} at ${currentWeight}lbs - skipping notification`);
      } else if (currentWeight <= previousWeight) {
        console.log(`❌ No new PR: ${currentWeight}lbs is not greater than previous PR of ${previousWeight}lbs`);
      } else {
        console.log(`❌ No new PR: improvement of ${(currentWeight - previousWeight).toFixed(1)}lbs is too small to register`);
      }
    }

    onSetComplete(setData);
  };

  const adjustValue = (value: number, delta: number, min = 0) => {
    return Math.max(min, value + delta);
  };

  const toggleSetExpanded = (setIndex: number) => {
    const newExpanded = new globalThis.Set(expandedSets);
    if (newExpanded.has(setIndex)) {
      newExpanded.delete(setIndex);
    } else {
      newExpanded.add(setIndex);
    }
    setExpandedSets(newExpanded);
  };

  if (!currentSet) return null;

  return (
    <Card className="bg-card card-shadow">
      <CardContent className="p-6">
        <p className="text-muted-foreground mb-4 text-center">
          {previousBest && isCardio 
            ? `Previous: ${Math.floor((previousBest.duration || 0) / 60)}:${String((previousBest.duration || 0) % 60).padStart(2, '0')}`
            : previousBest && `Previous: ${previousBest.weight} lbs × ${previousBest.reps} reps`
          }
        </p>
        
        <div className="bg-background rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-lg font-semibold text-foreground">
              Set {currentSet.setNumber}
            </span>
            {/* PR Display */}
            {currentPR && !isCardio && (
              <div className="flex items-center space-x-1 text-sm">
                <Trophy className="w-4 h-4 text-yellow-500" />
                <span className="text-muted-foreground">
                  PR: {currentPR.weight} lbs × {currentPR.reps}
                </span>
              </div>
            )}
          </div>
          
          {isCardio ? (
            /* Cardio Time and Distance Inputs */
            <div className="grid grid-cols-2 gap-4">
              {/* Time Input */}
              <div>
                <Label className="block text-sm text-muted-foreground mb-2">Time (minutes)</Label>
                <div className="flex items-center bg-muted/30 border border-border rounded-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempDuration(adjustValue(tempDuration, -30, 30))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Input
                    type="number"
                    value={Math.round(tempDuration / 60) || ''}
                    onChange={(e) => setTempDuration((parseFloat(e.target.value) || 0) * 60)}
                    className="flex-1 text-center text-2xl font-bold bg-white/10 border-none focus:ring-0 focus:outline-none text-foreground rounded -mx-3 py-2 min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="0"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempDuration(adjustValue(tempDuration, 30))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              
              {/* Distance Input */}
              <div>
                <Label className="block text-sm text-muted-foreground mb-2">Distance (miles)</Label>
                <div className="flex items-center bg-muted/30 border border-border rounded-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempDistance(Math.max(0, tempDistance - 0.1))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Input
                    type="number"
                    step="0.1"
                    value={tempDistance || ''}
                    onChange={(e) => setTempDistance(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="flex-1 text-center text-2xl font-bold bg-white/10 border-none focus:ring-0 focus:outline-none text-foreground rounded -mx-3 py-2 min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="0.0"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempDistance(tempDistance + 0.1)}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ) : isStretch ? (
            /* Stretch Time and Reps Inputs */
            <div className="grid grid-cols-2 gap-4">
              {/* Time Input */}
              <div>
                <Label className="block text-sm text-muted-foreground mb-2">Time (minutes)</Label>
                <div className="flex items-center bg-muted/30 border border-border rounded-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempDuration(adjustValue(tempDuration, -30, 30))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Input
                    type="number"
                    value={Math.round(tempDuration / 60) || ''}
                    onChange={(e) => setTempDuration((parseFloat(e.target.value) || 0) * 60)}
                    className="flex-1 text-center text-2xl font-bold bg-white/10 border-none focus:ring-0 focus:outline-none text-foreground rounded -mx-3 py-2 min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="0"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempDuration(adjustValue(tempDuration, 30))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              
              {/* Reps Input */}
              <div>
                <Label className="block text-sm text-muted-foreground mb-2">Reps</Label>
                <div className="flex items-center bg-muted/30 border border-border rounded-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempReps(adjustValue(tempReps, -1, 1))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Input
                    type="number"
                    value={tempReps || ''}
                    onChange={(e) => setTempReps(Math.max(1, parseInt(e.target.value) || 1))}
                    className="flex-1 text-center text-2xl font-bold bg-white/10 border-none focus:ring-0 focus:outline-none text-foreground rounded -mx-3 py-2 min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="1"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempReps(adjustValue(tempReps, 1, 1))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {/* Weight Input */}
              <div>
                <Label className="block text-sm text-muted-foreground mb-2">Weight (lbs)</Label>
                <div className="flex items-center bg-muted/30 border border-border rounded-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempWeight(adjustValue(tempWeight, -5))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Input
                    type="number"
                    value={tempWeight || ''}
                    onChange={(e) => setTempWeight(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="flex-1 text-center text-2xl font-bold bg-white/10 border-none focus:ring-0 focus:outline-none text-foreground rounded -mx-3 py-2 min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="0"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempWeight(adjustValue(tempWeight, 5))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {/* Bodyweight Button */}
                {userProfile?.weight && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempWeight(userProfile.weight || 0)}
                    className="mt-1 h-6 px-2 text-xs text-cyan-400 hover:text-cyan-300 hover:bg-cyan-400/10"
                    data-testid="button-bodyweight"
                  >
                    BW ({userProfile.weight} lbs)
                  </Button>
                )}
              </div>
              
              {/* Reps Input */}
              <div>
                <Label className="block text-sm text-muted-foreground mb-2">Reps</Label>
                <div className="flex items-center bg-muted/30 border border-border rounded-lg">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempReps(adjustValue(tempReps, -1, 1))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Minus className="w-4 h-4" />
                  </Button>
                  <Input
                    type="number"
                    value={tempReps || ''}
                    onChange={(e) => setTempReps(Math.max(1, parseInt(e.target.value) || 1))}
                    className="flex-1 text-center text-2xl font-bold bg-white/10 border-none focus:ring-0 focus:outline-none text-foreground rounded -mx-3 py-2 min-w-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    placeholder="0"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setTempReps(adjustValue(tempReps, 1))}
                    className="text-muted-foreground hover:text-foreground w-8 h-8 px-1 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
          
          <Button
            onClick={handleComplete}
            className="w-full mt-4 bg-secondary text-secondary-foreground hover:bg-secondary/90"
          >
            Complete Set
          </Button>
        </div>

        {/* Completed Sets */}
        <div className="mt-4 space-y-2">
          {sets.filter(set => set.completed).map((set, index) => (
            <Collapsible 
              key={set.setNumber}
              open={expandedSets.has(set.setNumber)}
              onOpenChange={() => toggleSetExpanded(set.setNumber)}
            >
              <CollapsibleTrigger asChild>
                <div className="bg-muted/50 rounded-lg p-3 flex items-center justify-between cursor-pointer hover:bg-muted/70 transition-colors">
                  <div className="flex items-center space-x-2">
                    <Check className="w-4 h-4 text-green-500" />
                    <span className="text-foreground font-medium">Set {set.setNumber} completed</span>
                  </div>
                  {expandedSets.has(set.setNumber) ? 
                    <ChevronUp className="w-4 h-4 text-muted-foreground" /> : 
                    <ChevronDown className="w-4 h-4 text-muted-foreground" />
                  }
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="bg-muted/30 rounded-lg p-3 mt-1 ml-6">
                  {isCardio ? (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Duration:</span>
                        <span className="text-foreground">
                          {Math.floor((set.duration || 0) / 60)}:{String((set.duration || 0) % 60).padStart(2, '0')}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm mt-1">
                        <span className="text-muted-foreground">Distance:</span>
                        <span className="text-foreground">{set.distance || 0} miles</span>
                      </div>
                    </>
                  ) : isStretch ? (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Duration:</span>
                        <span className="text-foreground">
                          {Math.floor((set.duration || 0) / 60)}:{String((set.duration || 0) % 60).padStart(2, '0')}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm mt-1">
                        <span className="text-muted-foreground">Reps:</span>
                        <span className="text-foreground">{set.reps || 0} reps</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Weight:</span>
                        <span className="text-foreground">{set.weight || 0} lbs</span>
                      </div>
                      <div className="flex justify-between text-sm mt-1">
                        <span className="text-muted-foreground">Reps:</span>
                        <span className="text-foreground">{set.reps || 0} reps</span>
                      </div>
                    </>
                  )}
                </div>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      </CardContent>

      {/* PR Congratulations Popup */}
      <Dialog open={showPRCongrats} onOpenChange={setShowPRCongrats}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-center text-foreground flex items-center justify-center space-x-2">
              <Trophy className="w-6 h-6 text-yellow-500" />
              <span>New Personal Record!</span>
            </DialogTitle>
          </DialogHeader>
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">
              Congratulations on your new PR for
            </p>
            <div className="bg-background rounded-lg p-4">
              <h3 className="font-semibold text-foreground">{exerciseName}</h3>
              {newPR && (
                <p className="text-lg font-bold text-secondary">
                  {newPR.weight} lbs × {newPR.reps} reps
                </p>
              )}
            </div>
            <Button 
              onClick={() => setShowPRCongrats(false)}
              className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90"
            >
              Awesome!
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
