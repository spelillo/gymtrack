import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Play, MapPin, Timer, Zap } from "lucide-react";

interface RunningSession {
  id: string;
  type: "running" | "walking" | "jogging";
  startTime: Date;
  endTime?: Date;
  distance: number; // in miles
  duration: number; // in seconds
  pace: string; // min/mile
  calories: number;
  route?: {
    coordinates: { lat: number; lng: number }[];
    name?: string;
  };
}

export default function RunningNewPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activityType, setActivityType] = useState<"running" | "walking" | "jogging">("running");
  const [isTracking, setIsTracking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentSession, setCurrentSession] = useState<Partial<RunningSession> | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [distance, setDistance] = useState(0);
  const [pace, setPace] = useState("0:00");
  const [calories, setCalories] = useState(0);

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isTracking && !isPaused) {
      interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTracking, isPaused]);

  // Calculate pace when distance or time changes
  useEffect(() => {
    if (distance > 0 && elapsedTime > 0) {
      const minutes = elapsedTime / 60;
      const paceMinutes = minutes / distance;
      const paceMinutesFloor = Math.floor(paceMinutes);
      const paceSeconds = Math.floor((paceMinutes - paceMinutesFloor) * 60);
      setPace(`${paceMinutesFloor}:${paceSeconds.toString().padStart(2, '0')}`);
      
      // Estimate calories (rough calculation)
      const estimatedCalories = Math.round(distance * 100 * (activityType === 'running' ? 1.2 : activityType === 'jogging' ? 1.0 : 0.7));
      setCalories(estimatedCalories);
    }
  }, [distance, elapsedTime, activityType]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  const handleStart = () => {
    setIsTracking(true);
    setIsPaused(false);
    setCurrentSession({
      id: `run_${Date.now()}`,
      type: activityType,
      startTime: new Date(),
      distance: 0,
      duration: 0,
      pace: "0:00",
      calories: 0,
    });
    
    toast({
      title: `${activityType.charAt(0).toUpperCase() + activityType.slice(1)} Started!`,
      description: "GPS tracking is now active",
    });
  };

  const handlePause = () => {
    setIsPaused(!isPaused);
    toast({
      title: isPaused ? "Resumed" : "Paused",
      description: isPaused ? "Tracking resumed" : "Activity paused",
    });
  };

  const handleStop = () => {
    setIsTracking(false);
    setIsPaused(false);
    
    const finalSession: RunningSession = {
      id: currentSession?.id || `run_${Date.now()}`,
      type: activityType,
      startTime: currentSession?.startTime || new Date(),
      endTime: new Date(),
      distance,
      duration: elapsedTime,
      pace,
      calories,
    };

    // Navigate to completion screen
    setLocation(`/running/complete?session=${encodeURIComponent(JSON.stringify(finalSession))}`);
  };

  const handleManualEntry = () => {
    setLocation("/running/manual");
  };

  const activityTypes = [
    { value: "running", label: "Running", icon: "🏃‍♂️", color: "bg-red-500" },
    { value: "jogging", label: "Jogging", icon: "🚶‍♂️", color: "bg-orange-500" },
    { value: "walking", label: "Walking", icon: "🚶", color: "bg-green-500" },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card px-4 py-3 flex items-center justify-between border-b">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-lg font-semibold">Start Activity</h1>
        <Button variant="ghost" size="sm" onClick={handleManualEntry}>
          Manual
        </Button>
      </header>

      <main className="p-4 space-y-6">
        {!isTracking ? (
          <>
            {/* Activity Type Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="w-5 h-5" />
                  Activity Type
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-3">
                  {activityTypes.map((type) => (
                    <Button
                      key={type.value}
                      variant={activityType === type.value ? "default" : "outline"}
                      className={`h-20 flex flex-col gap-2 ${
                        activityType === type.value ? type.color : ""
                      }`}
                      onClick={() => setActivityType(type.value as any)}
                    >
                      <span className="text-2xl">{type.icon}</span>
                      <span className="text-sm">{type.label}</span>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* GPS Status */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <MapPin className="w-5 h-5 text-green-500" />
                    <div>
                      <p className="font-medium">GPS Ready</p>
                      <p className="text-sm text-muted-foreground">Location accuracy: High</p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="bg-green-100 text-green-800">
                    Ready
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Start Button */}
            <Card>
              <CardContent className="p-6">
                <Button 
                  size="lg" 
                  className="w-full h-16 text-lg bg-green-500 hover:bg-green-600"
                  onClick={handleStart}
                >
                  <Play className="w-6 h-6 mr-2" />
                  Start {activityType.charAt(0).toUpperCase() + activityType.slice(1)}
                </Button>
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            {/* Live Tracking Stats */}
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-primary">{formatTime(elapsedTime)}</div>
                  <div className="text-sm text-muted-foreground">Time</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-secondary">{distance.toFixed(2)}</div>
                  <div className="text-sm text-muted-foreground">Miles</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-accent">{pace}</div>
                  <div className="text-sm text-muted-foreground">Pace /mi</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4 text-center">
                  <div className="text-3xl font-bold text-orange-500">{calories}</div>
                  <div className="text-sm text-muted-foreground">Calories</div>
                </CardContent>
              </Card>
            </div>

            {/* Map Placeholder */}
            <Card>
              <CardContent className="p-4">
                <div className="bg-muted rounded-lg h-48 flex items-center justify-center">
                  <div className="text-center">
                    <MapPin className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">GPS Map View</p>
                    <p className="text-xs text-muted-foreground">Route tracking active</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Control Buttons */}
            <div className="grid grid-cols-2 gap-4">
              <Button 
                variant="outline" 
                size="lg" 
                onClick={handlePause}
                className={isPaused ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}
              >
                {isPaused ? "Resume" : "Pause"}
              </Button>
              <Button 
                variant="destructive" 
                size="lg" 
                onClick={handleStop}
              >
                <Timer className="w-4 h-4 mr-2" />
                Finish
              </Button>
            </div>

            {/* Manual Distance Entry (for demo purposes) */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Manual Entry (Demo)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2">
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="Distance (miles)"
                    value={distance || ""}
                    onChange={(e) => setDistance(parseFloat(e.target.value) || 0)}
                    className="flex-1"
                  />
                  <Button 
                    variant="outline" 
                    onClick={() => setDistance(prev => prev + 0.1)}
                  >
                    +0.1
                  </Button>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}