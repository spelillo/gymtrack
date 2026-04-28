import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Camera, Share2, Trophy, Clock, Dumbbell } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface WorkoutData {
  name: string;
  duration: number; // in seconds
  exercises: Array<{
    name: string;
    sets: Array<{
      reps: number;
      weight?: number;
      duration?: number;
    }>;
  }>;
  personalRecords?: Array<{
    exercise: string;
    type: string;
    value: number;
  }>;
}

interface PostPumpModalProps {
  isOpen: boolean;
  onClose: () => void;
  workoutData: WorkoutData;
  onPost: (caption: string, includePhoto: boolean) => void;
  onSkip: () => void;
}

export function PostPumpModal({ isOpen, onClose, workoutData, onPost, onSkip }: PostPumpModalProps) {
  const { toast } = useToast();
  const [caption, setCaption] = useState("");
  const [includePhoto, setIncludePhoto] = useState(false);

  console.log("PostPumpModal rendered with isOpen:", isOpen);

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
  };

  const generateAutoCaption = () => {
    const totalSets = workoutData.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
    const hasWeightLifting = workoutData.exercises.some(ex => 
      ex.sets.some(set => (set.weight || 0) > 0)
    );
    const hasCardio = workoutData.exercises.some(ex => 
      ex.sets.some(set => set.duration && set.duration > 0)
    );

    let autoCaption = `Just crushed a ${formatDuration(workoutData.duration)} ${workoutData.name.toLowerCase()}! `;
    
    if (hasWeightLifting && hasCardio) {
      autoCaption += `Mixed ${totalSets} sets of strength and cardio. `;
    } else if (hasWeightLifting) {
      autoCaption += `Completed ${totalSets} sets and feeling strong! `;
    } else if (hasCardio) {
      autoCaption += `Cardio session complete - endurance building! `;
    }

    if (workoutData.personalRecords && workoutData.personalRecords.length > 0) {
      autoCaption += `💪 Hit ${workoutData.personalRecords.length} personal record${workoutData.personalRecords.length > 1 ? 's' : ''}!`;
    }

    autoCaption += " #LiftBud #WorkoutComplete #FitnessJourney";
    return autoCaption;
  };

  const handlePost = () => {
    const finalCaption = caption || generateAutoCaption();
    onPost(finalCaption, includePhoto);
  };

  const handleTakePhoto = () => {
    // In real app, this would open camera
    setIncludePhoto(!includePhoto);
    toast({
      title: includePhoto ? "Photo removed" : "Photo ready!",
      description: includePhoto ? "Your pump photo has been removed" : "Ready to show off your pump!",
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-500" />
            Post Your Pump!
          </DialogTitle>
          <DialogDescription>
            Share your workout achievement with your friends and community!
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Workout Summary Card */}
          <Card className="bg-gradient-to-r from-primary/10 to-secondary/10">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-lg">{workoutData.name}</h3>
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  Complete!
                </Badge>
              </div>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span>{formatDuration(workoutData.duration)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-muted-foreground" />
                  <span>{workoutData.exercises.length} exercises</span>
                </div>
              </div>

              {/* Personal Records */}
              {workoutData.personalRecords && workoutData.personalRecords.length > 0 && (
                <div className="mt-3 pt-3 border-t border-muted">
                  <div className="flex items-center gap-2 mb-2">
                    <Trophy className="w-4 h-4 text-yellow-500" />
                    <span className="text-sm font-medium">New Personal Records!</span>
                  </div>
                  <div className="space-y-1">
                    {workoutData.personalRecords.slice(0, 2).map((pr, index) => (
                      <div key={index} className="text-xs bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded">
                        <span className="font-medium">{pr.exercise}</span> - {pr.value} {pr.type === 'weight' ? 'lbs' : pr.type}
                      </div>
                    ))}
                    {workoutData.personalRecords.length > 2 && (
                      <div className="text-xs text-muted-foreground">
                        +{workoutData.personalRecords.length - 2} more PRs
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Photo Section */}
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">Show off your pump!</h4>
                  <p className="text-sm text-muted-foreground">Add a post-workout photo</p>
                </div>
                <Button
                  variant={includePhoto ? "default" : "outline"}
                  size="sm"
                  onClick={handleTakePhoto}
                  className={includePhoto ? "bg-green-500 hover:bg-green-600" : ""}
                >
                  <Camera className="w-4 h-4 mr-2" />
                  {includePhoto ? "Photo Ready!" : "Add Photo"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Caption Input */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Caption (Optional)</label>
            <Textarea
              placeholder={generateAutoCaption()}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="min-h-[100px] resize-none"
            />
            <div className="text-xs text-muted-foreground">
              {caption.length === 0 && "We'll use a default caption if you leave this blank"}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pt-4">
            <Button variant="outline" className="flex-1" onClick={onSkip}>
              Skip & Save
            </Button>
            <Button className="flex-1 bg-green-500 hover:bg-green-600" onClick={handlePost}>
              <Share2 className="w-4 h-4 mr-2" />
              Post Your Pump!
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}