import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { MapPin, Clock, Zap, Trophy, History, Save, Camera } from "lucide-react";

interface RunningSession {
  id: string;
  type: "running" | "walking" | "jogging";
  startTime: Date;
  endTime?: Date;
  distance: number;
  duration: number;
  pace: string;
  calories: number;
}

export default function RunningCompletePage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [workoutTitle, setWorkoutTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [visibility, setVisibility] = useState<"public" | "followers" | "private">("followers");

  // Get session data from URL params (in real app, this would come from backend)
  const urlParams = new URLSearchParams(window.location.search);
  const sessionData = urlParams.get('session');
  
  let session: RunningSession;
  try {
    session = sessionData ? JSON.parse(decodeURIComponent(sessionData)) : null;
  } catch {
    session = {
      id: "demo",
      type: "running",
      startTime: new Date(),
      endTime: new Date(),
      distance: 3.2,
      duration: 1980, // 33 minutes
      pace: "10:22",
      calories: 384,
    };
  }

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    }
    return `${minutes}m ${secs}s`;
  };

  const generateAutoTitle = () => {
    const hour = session.startTime.getHours();
    let timeOfDay = "Morning";
    if (hour >= 12 && hour < 17) timeOfDay = "Afternoon";
    else if (hour >= 17) timeOfDay = "Evening";
    
    return `${timeOfDay} ${session.type.charAt(0).toUpperCase() + session.type.slice(1)}`;
  };

  const handleViewHistory = async () => {
    // Save the workout and redirect to history page
    toast({
      title: "Workout Saved!",
      description: "Your activity has been saved to your history",
    });
    
    setLocation("/history");
  };

  const handleSaveAndHome = async () => {
    // In real app, this would save to workout history
    toast({
      title: "Workout Saved!",
      description: "Your activity has been saved to your history",
    });
    
    setLocation("/");
  };

  const achievements = [
    { icon: "🏃‍♂️", text: "First run this week!", type: "milestone" },
    { icon: "⚡", text: "Personal best pace!", type: "pr" },
    { icon: "🔥", text: "5 day streak!", type: "streak" },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card px-4 py-3 border-b">
        <h1 className="text-lg font-semibold text-center">Workout Complete!</h1>
      </header>

      <main className="p-4 space-y-6">
        {/* Map View (Placeholder) */}
        <Card>
          <CardContent className="p-0">
            <div className="bg-gradient-to-br from-green-400 to-blue-500 rounded-t-lg h-48 flex items-center justify-center relative">
              <div className="text-center text-white">
                <MapPin className="w-12 h-12 mx-auto mb-2" />
                <p className="text-lg font-semibold">Route Map</p>
                <p className="text-sm opacity-90">{session.distance.toFixed(2)} miles tracked</p>
              </div>
              {/* Mock route line */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 200 100">
                <path
                  d="M20,80 Q50,20 100,50 Q150,80 180,30"
                  stroke="white"
                  strokeWidth="3"
                  fill="none"
                  strokeLinecap="round"
                  opacity="0.8"
                />
              </svg>
            </div>
          </CardContent>
        </Card>

        {/* Workout Title */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Workout Title</CardTitle>
          </CardHeader>
          <CardContent>
            <Input
              placeholder={generateAutoTitle()}
              value={workoutTitle}
              onChange={(e) => setWorkoutTitle(e.target.value)}
              className="text-lg font-semibold"
            />
          </CardContent>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-primary">{session.distance.toFixed(2)}</div>
              <div className="text-sm text-muted-foreground flex items-center justify-center gap-1">
                <MapPin className="w-3 h-3" />
                Miles
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-secondary">{session.pace}</div>
              <div className="text-sm text-muted-foreground flex items-center justify-center gap-1">
                <Zap className="w-3 h-3" />
                Pace /mi
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-accent">{formatTime(session.duration)}</div>
              <div className="text-sm text-muted-foreground flex items-center justify-center gap-1">
                <Clock className="w-3 h-3" />
                Time
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-orange-500">{session.calories}</div>
              <div className="text-sm text-muted-foreground">Calories</div>
            </CardContent>
          </Card>
        </div>

        {/* Achievements */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="w-5 h-5" />
              Achievements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {achievements.map((achievement, index) => (
                <div key={index} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <span className="text-2xl">{achievement.icon}</span>
                  <div className="flex-1">
                    <p className="font-medium">{achievement.text}</p>
                  </div>
                  <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                    {achievement.type === 'pr' ? 'PR' : achievement.type === 'milestone' ? 'New' : 'Streak'}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Share Options */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Share Your Achievement</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Textarea
              placeholder="Add a caption... (optional)"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="min-h-[80px]"
            />
            
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1">
                <Camera className="w-4 h-4 mr-2" />
                Add Photo
              </Button>
              <Button variant="outline" size="sm" className="flex-1">
                Public
              </Button>
              <Button variant="outline" size="sm" className="flex-1">
                Followers
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-4 pb-6">
          <Button 
            variant="outline" 
            size="lg" 
            onClick={handleSaveAndHome}
            className="h-14"
          >
            <Save className="w-5 h-5 mr-2" />
            Save & Go Home
          </Button>
          <Button 
            size="lg" 
            onClick={handleViewHistory}
            className="h-14 bg-green-500 hover:bg-green-600"
          >
            <History className="w-5 h-5 mr-2" />
            View History
          </Button>
        </div>
      </main>
    </div>
  );
}