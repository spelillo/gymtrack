import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Sparkles, Loader2, Play, Lightbulb } from "lucide-react";
import type { Exercise } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

// Example prompts based on the 1000 AI training patterns
const examplePrompts = [
  "I want a power day: bench, squat, deadlift",
  "Give me a strength workout focused on legs",
  "I'm tired — give me a light mobility session",
  "I play basketball — give me a workout for vertical jump",
  "I sit all day — give me a posture-focused workout",
  "I want to train like an MMA fighter",
  "Build me a workout with no equipment at all",
  "I'm a busy parent — give me a quick workout during nap time"
];

export default function AIWorkout() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [userInput, setUserInput] = useState("");
  const [showExamples, setShowExamples] = useState(true);


  // Fetch all exercises for AI to work with
  const { data: exercises = [] } = useQuery<Exercise[]>({
    queryKey: ["/api/exercises"],
  });

  const generateMutation = useMutation({
    mutationFn: async (input: string) => {
      const response = await apiRequest("POST", "/api/ai/generate-workout", {
        userInput: input,
      });
      return response.json();
    },
    onSuccess: (workout) => {
      // Immediately navigate to preview instead of showing generated workout
      const workoutPlan = {
        id: `ai-${Date.now()}`,
        name: workout.name,
        description: workout.description,
        category: workout.category,
        exercises: workout.exercises.map((ex: any) => ex.exerciseId),
        estimatedDuration: workout.estimatedDuration,
        difficulty: workout.difficulty
      };
      
      const planQuery = encodeURIComponent(JSON.stringify(workoutPlan));
      setLocation(`/workout/preview?plan=${planQuery}`);
      
      toast({
        title: "Workout Generated!",
        description: `Created "${workout.name}" with ${workout.exercises.length} exercises`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate workout. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleGenerate = () => {
    if (!userInput.trim()) {
      toast({
        title: "Input Required",
        description: "Please describe what type of workout you want.",
        variant: "destructive",
      });
      return;
    }

    generateMutation.mutate(userInput);
  };



  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Header */}
      <header className="bg-card px-4 py-6 card-shadow">
        <div className="flex items-center space-x-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/")}
            className="text-foreground hover:bg-muted/20"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center space-x-2">
            <Sparkles className="w-6 h-6 text-purple-500" />
            <h1 className="text-2xl font-bold text-foreground">Smart Workout Generator</h1>
          </div>
        </div>
      </header>

      <main className="px-4 py-6 space-y-6">
        {/* Input Section */}
          <Card className="bg-card card-shadow">
          <CardHeader>
            <CardTitle className="text-foreground flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-purple-500" />
              <span>Describe Your Ideal Workout</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Textarea
                placeholder="Tell me what kind of workout you want! For example:
• 30-minute push workout focusing on chest and shoulders
• Quick leg day with squats and deadlifts 
• Full body functional training for beginners
• Upper body strength workout with dumbbells
• 45-minute back and bicep session"
                value={userInput}
                onChange={(e) => setUserInput(e.target.value)}
                className="min-h-[120px] bg-input border-border text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <Button
              onClick={handleGenerate}
              disabled={generateMutation.isPending || !userInput.trim()}
              className="w-full bg-purple-500 hover:bg-purple-600 text-white"
            >
              {generateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating Workout...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Workout
                </>
              )}
            </Button>
          </CardContent>
        </Card>
        {/* Smart Example Prompts */}
        {!generateMutation.isPending && showExamples && (
          <Card className="bg-card card-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-foreground text-lg flex items-center space-x-2">
                <Lightbulb className="w-5 h-5 text-yellow-500" />
                <span>Smart Workout Ideas</span>
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowExamples(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                Hide
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-sm text-muted-foreground mb-3">
                Based on 1000+ workout patterns. Click any example to use it:
              </div>
              
              <div className="space-y-2">
                <div className="text-xs font-medium text-foreground mb-2 flex items-center space-x-1">
                  <Badge variant="secondary" className="text-xs">Training Focus</Badge>
                </div>
                {[
                  "I want a power day: bench, squat, deadlift",
                  "Give me a strength workout focused on legs",
                  "Build me a push day with heavy compound lifts"
                ].map((example, index) => (
                  <Button
                    key={index}
                    variant="ghost"
                    size="sm"
                    onClick={() => setUserInput(example)}
                    className="w-full text-left justify-start h-auto p-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/20"
                  >
                    "{example}"
                  </Button>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-foreground mb-2 flex items-center space-x-1">
                  <Badge variant="secondary" className="text-xs">Mood & Energy</Badge>
                </div>
                {[
                  "I'm tired — give me a light mobility session",
                  "I'm feeling pumped — give me a powerlifting-style workout",
                  "I'm stressed — give me a calming flow workout"
                ].map((example, index) => (
                  <Button
                    key={index}
                    variant="ghost"
                    size="sm"
                    onClick={() => setUserInput(example)}
                    className="w-full text-left justify-start h-auto p-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/20"
                  >
                    "{example}"
                  </Button>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-foreground mb-2 flex items-center space-x-1">
                  <Badge variant="secondary" className="text-xs">Sport & Lifestyle</Badge>
                </div>
                {[
                  "I play basketball — give me a workout for vertical jump",
                  "I sit all day — give me a posture-focused workout",
                  "I'm a busy parent — give me a quick workout during nap time"
                ].map((example, index) => (
                  <Button
                    key={index}
                    variant="ghost"
                    size="sm"
                    onClick={() => setUserInput(example)}
                    className="w-full text-left justify-start h-auto p-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/20"
                  >
                    "{example}"
                  </Button>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-foreground mb-2 flex items-center space-x-1">
                  <Badge variant="secondary" className="text-xs">Equipment & Location</Badge>
                </div>
                {[
                  "Build me a workout with no equipment at all",
                  "I want a workout I can do in a hotel room",
                  "Create a workout with dumbbells and a bench"
                ].map((example, index) => (
                  <Button
                    key={index}
                    variant="ghost"
                    size="sm"
                    onClick={() => setUserInput(example)}
                    className="w-full text-left justify-start h-auto p-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/20"
                  >
                    "{example}"
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {!showExamples && !generateMutation.isPending && (
          <Card className="bg-card card-shadow">
            <CardContent className="pt-6">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowExamples(true)}
                className="w-full text-muted-foreground hover:text-foreground"
              >
                <Lightbulb className="w-4 h-4 mr-2" />
                Show workout ideas
              </Button>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}