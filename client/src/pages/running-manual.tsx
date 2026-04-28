import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Save, Clock, MapPin, Zap } from "lucide-react";

interface ManualRunningEntry {
  type: "running" | "walking" | "jogging";
  distance: number;
  duration: number; // in seconds
  date: Date;
  notes?: string;
}

export default function RunningManualPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activityType, setActivityType] = useState<"running" | "walking" | "jogging">("running");
  const [distance, setDistance] = useState("");
  const [hours, setHours] = useState("");
  const [minutes, setMinutes] = useState("");
  const [seconds, setSeconds] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  const calculatePace = () => {
    const distanceNum = parseFloat(distance);
    const totalSeconds = parseInt(hours || "0") * 3600 + parseInt(minutes || "0") * 60 + parseInt(seconds || "0");
    
    if (distanceNum > 0 && totalSeconds > 0) {
      const paceMinutes = (totalSeconds / 60) / distanceNum;
      const paceMinutesFloor = Math.floor(paceMinutes);
      const paceSecondsCalc = Math.floor((paceMinutes - paceMinutesFloor) * 60);
      return `${paceMinutesFloor}:${paceSecondsCalc.toString().padStart(2, '0')}`;
    }
    return "0:00";
  };

  const calculateCalories = () => {
    const distanceNum = parseFloat(distance);
    if (distanceNum > 0) {
      const multiplier = activityType === 'running' ? 120 : activityType === 'jogging' ? 100 : 70;
      return Math.round(distanceNum * multiplier);
    }
    return 0;
  };

  const handleSave = async () => {
    const distanceNum = parseFloat(distance);
    const totalSeconds = parseInt(hours || "0") * 3600 + parseInt(minutes || "0") * 60 + parseInt(seconds || "0");

    if (!distanceNum || distanceNum <= 0) {
      toast({
        title: "Invalid Distance",
        description: "Please enter a valid distance",
        variant: "destructive",
      });
      return;
    }

    if (!totalSeconds || totalSeconds <= 0) {
      toast({
        title: "Invalid Duration",
        description: "Please enter a valid duration",
        variant: "destructive",
      });
      return;
    }

    const entry: ManualRunningEntry = {
      type: activityType,
      distance: distanceNum,
      duration: totalSeconds,
      date: new Date(date),
      notes: notes || undefined,
    };

    // In real app, this would save to backend
    console.log("Saving manual entry:", entry);

    const pace = calculatePace();
    const calories = calculateCalories();

    // Create a session object for the completion page
    const session = {
      id: `manual_${Date.now()}`,
      type: activityType,
      startTime: new Date(date),
      endTime: new Date(date),
      distance: distanceNum,
      duration: totalSeconds,
      pace,
      calories,
    };

    toast({
      title: "Activity Saved!",
      description: `${activityType} recorded successfully`,
    });

    // Navigate to completion screen
    setLocation(`/running/complete?session=${encodeURIComponent(JSON.stringify(session))}`);
  };

  const formatDuration = () => {
    const h = parseInt(hours || "0");
    const m = parseInt(minutes || "0");
    const s = parseInt(seconds || "0");
    
    if (h > 0) {
      return `${h}h ${m}m ${s}s`;
    }
    return `${m}m ${s}s`;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card px-4 py-3 flex items-center justify-between border-b">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/running/new")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <h1 className="text-lg font-semibold">Manual Entry</h1>
        <div className="w-10" />
      </header>

      <main className="p-4 space-y-6">
        {/* Activity Type */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Activity Type</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={activityType} onValueChange={(value: any) => setActivityType(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="running">🏃‍♂️ Running</SelectItem>
                <SelectItem value="jogging">🚶‍♂️ Jogging</SelectItem>
                <SelectItem value="walking">🚶 Walking</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Distance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="w-4 h-4" />
              Distance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                step="0.1"
                placeholder="0.0"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                className="text-lg"
              />
              <span className="text-muted-foreground">miles</span>
            </div>
          </CardContent>
        </Card>

        {/* Duration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="w-4 h-4" />
              Duration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-sm">Hours</Label>
                <Input
                  type="number"
                  min="0"
                  max="23"
                  placeholder="0"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-sm">Minutes</Label>
                <Input
                  type="number"
                  min="0"
                  max="59"
                  placeholder="0"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-sm">Seconds</Label>
                <Input
                  type="number"
                  min="0"
                  max="59"
                  placeholder="0"
                  value={seconds}
                  onChange={(e) => setSeconds(e.target.value)}
                />
              </div>
            </div>
            {(hours || minutes || seconds) && (
              <p className="text-sm text-muted-foreground mt-2">
                Total: {formatDuration()}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Date */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Date</CardTitle>
          </CardHeader>
          <CardContent>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </CardContent>
        </Card>

        {/* Calculated Stats */}
        {distance && (hours || minutes || seconds) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Zap className="w-4 h-4" />
                Calculated Stats
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-primary">{calculatePace()}</div>
                  <div className="text-sm text-muted-foreground">Pace /mi</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-500">{calculateCalories()}</div>
                  <div className="text-sm text-muted-foreground">Calories</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Notes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notes (Optional)</CardTitle>
          </CardHeader>
          <CardContent>
            <Input
              placeholder="How did it feel? Any observations..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </CardContent>
        </Card>

        {/* Save Button */}
        <Button 
          size="lg" 
          className="w-full h-14 bg-green-500 hover:bg-green-600"
          onClick={handleSave}
        >
          <Save className="w-5 h-5 mr-2" />
          Save Activity
        </Button>
      </main>
    </div>
  );
}