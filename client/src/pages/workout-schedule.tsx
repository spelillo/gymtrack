import { useState, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { ArrowLeft, Calendar, Plus, Dumbbell, Zap, Activity, Heart } from "lucide-react";
import BottomNav from "@/components/bottom-nav";
import WorkoutCard from "@/components/workout-card";

import type { WorkoutPlan } from "@shared/schema";

export default function WorkoutSchedule() {
  const [, setLocation] = useLocation();
  const [match] = useRoute("/workout/schedule");
  const { toast } = useToast();
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  
  // Get URL params
  const urlParams = new URLSearchParams(window.location.search);
  const selectedDate = urlParams.get('date') || '';
  const selectedDay = urlParams.get('day') || '';

  // Fetch existing workout plans
  const { data: workoutPlans = [] } = useQuery<WorkoutPlan[]>({
    queryKey: ["/api/workout-plans"],
  });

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
      id: "functional",
      name: "Functional Training",
      description: "Movement patterns",
      icon: Activity,
      color: "bg-accent",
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
  const [generatorModalOpen, setGeneratorModalOpen] = useState<boolean>(false);
  const [generatorOptions, setGeneratorOptions] = useState({
    category: "",
    duration: 30,
    exerciseCount: 5
  });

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

  const handleSubcategorySelect = (subcategory: string) => {
    setSelectedCategory(subcategory);
    setGeneratorOptions(prev => ({ ...prev, category: subcategory }));
    setGeneratorModalOpen(true);
    setShowSubcategories(false);
  };

  const handleScheduleWorkout = async () => {
    try {
      // Generate workout using local AI service
      const response = await fetch("/api/workout-plans/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          category: generatorOptions.category,
          duration: generatorOptions.duration,
          exerciseCount: generatorOptions.exerciseCount
        })
      });
      
      if (!response.ok) throw new Error("Failed to generate workout");
      
      const generatedPlan = await response.json();
      
      // Store schedule info in the generated plan
      generatedPlan.isScheduled = true;
      generatedPlan.scheduledDate = selectedDate;
      generatedPlan.scheduledDay = selectedDay;
      
      setGeneratorModalOpen(false);
      
      // Navigate to workout preview with schedule context
      const encodedPlan = encodeURIComponent(JSON.stringify(generatedPlan));
      setLocation(`/workout/preview?plan=${encodedPlan}&mode=schedule`);
      
    } catch (error) {
      console.error("Failed to generate workout:", error);
      toast({
        title: "Error",
        description: "Failed to generate workout. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handlePlanSelect = async (planId: string) => {
    try {
      // Schedule the existing plan for this date
      const plan = workoutPlans.find(p => p.id === planId);
      if (!plan) throw new Error("Plan not found");

      toast({
        title: "Workout Scheduled!",
        description: `${plan.name} scheduled for ${selectedDay} ${selectedDate}`
      });
      
      // Navigate back to home
      setLocation("/app");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to schedule workout. Please try again.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card px-4 py-3 flex items-center justify-between card-shadow relative z-10">
        <div className="flex items-center space-x-3">
          <Button 
            size="icon" 
            variant="ghost" 
            onClick={() => setLocation("/app")}
            className="rounded-full"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-lg font-bold text-foreground">Schedule Workout</h2>
              <p className="text-sm text-muted-foreground">{selectedDay} {selectedDate}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-20 px-4">


        {/* Create New Workout */}
        <section className="mb-8">
          <h3 className="text-xl font-bold mb-4">Create New Workout</h3>
          
          {!showSubcategories ? (
            <div className="space-y-4">
              {workoutTypes.map((type) => (
                <WorkoutCard
                  key={type.id}
                  icon={type.icon}
                  name={type.name}
                  description={type.description}
                  iconColor={type.color}
                  onClick={() => handleWorkoutTypeSelect(type.id)}
                />
              ))}
              
              {/* Running Card */}
              <WorkoutCard
                icon={() => (
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <circle cx="8" cy="4" r="2"/>
                    <path d="M6.5 7.5l1.5 0.5v2l3 0.5l1-1.5v4.5l-1.5 1.5v3h-1.5v-2.5l-1.5-1.5v-2l-1-0.5z"/>
                    <path d="M10.5 10l2 1.5v1l-1.5 1.5l1 1.5v1.5h-1v-1l-1-1.5v-1.5l0.5-1z"/>
                    <rect x="3" y="17" width="18" height="2" rx="1"/>
                    <rect x="5" y="15" width="14" height="2" rx="0.5"/>
                    <circle cx="6" cy="19.5" r="1"/>
                    <circle cx="18" cy="19.5" r="1"/>
                  </svg>
                )}
                name="Running Jogging & Walking"
                description="Manual tracking for running, jogging, and walking"
                iconColor="bg-blue-700"
                onClick={() => {
                  setGeneratorOptions(prev => ({ ...prev, category: "running" }));
                  setGeneratorModalOpen(true);
                }}
              />
            </div>
          ) : (
            <div className="space-y-4">
              <Button 
                variant="ghost" 
                onClick={() => setShowSubcategories(false)}
                className="mb-4"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Categories
              </Button>
              
              {workoutTypes.find(t => t.id === selectedWorkoutType)?.subcategories?.map((sub) => (
                <Card 
                  key={sub.id}
                  className="bg-card cursor-pointer hover:bg-card/80 transition-colors card-shadow"
                  onClick={() => handleSubcategorySelect(sub.id)}
                >
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-foreground">{sub.name}</h4>
                      <p className="text-sm text-muted-foreground">{sub.description}</p>
                    </div>
                    <Plus className="w-5 h-5 text-muted-foreground" />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>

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
                onValueChange={(value) => setGeneratorOptions(prev => ({ ...prev, duration: parseInt(value) }))}
              >
                <SelectTrigger className="bg-background border-border">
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
                onClick={() => handleScheduleWorkout()}
                className="flex-1 bg-secondary text-secondary-foreground hover:bg-secondary/90"
              >
                Generate Workout
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <BottomNav currentPage="home" />
    </div>
  );
}