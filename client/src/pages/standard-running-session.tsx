import React, { useState, useEffect } from 'react';
import { useLocation, useRoute } from 'wouter';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Play, Square, Flag, MapPin } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/hooks/use-auth';

interface Lap {
  number: number;
  time: number;
  lapTime: number;
}

const StandardRunningSession = () => {
  const [location, setLocation] = useLocation();
  const [match, params] = useRoute('/standard-running/:activity/new');
  const { toast } = useToast();
  const { user } = useAuth();
  
  const [isActive, setIsActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [pausedTime, setPausedTime] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [laps, setLaps] = useState<Lap[]>([]);
  const [isCompleted, setIsCompleted] = useState(false);
  const [distance, setDistance] = useState('');
  const [notes, setNotes] = useState('');

  const activityName = params?.activity || 'running';
  const displayName = activityName.charAt(0).toUpperCase() + activityName.slice(1);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isActive && !isPaused && startTime) {
      interval = setInterval(() => {
        setElapsedTime(Date.now() - startTime.getTime() - pausedTime);
      }, 10); // Update every 10ms for smooth millisecond display
    }
    return () => clearInterval(interval);
  }, [isActive, isPaused, startTime, pausedTime]);

  const formatTime = (milliseconds: number) => {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const ms = Math.floor((milliseconds % 1000) / 10); // Show centiseconds
    
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
  };

  const handleStartStop = () => {
    if (!isActive) {
      // Start the timer
      setStartTime(new Date());
      setIsActive(true);
      setIsPaused(false);
      setPausedTime(0);
    } else if (isPaused) {
      // Resume the timer
      const pauseDuration = Date.now() - (startTime?.getTime() || 0) - elapsedTime;
      setPausedTime(prev => prev + pauseDuration);
      setIsPaused(false);
    } else {
      // Pause the timer
      setIsPaused(true);
    }
  };

  const handleCompleteWorkout = () => {
    setIsActive(false);
    setIsPaused(false);
    setIsCompleted(true);
  };

  const handleLap = () => {
    if (isActive && !isPaused && startTime) {
      const currentTime = elapsedTime;
      const lastLapTime = laps.length > 0 ? laps[laps.length - 1].time : 0;
      const lapTime = currentTime - lastLapTime;
      
      const newLap: Lap = {
        number: laps.length + 1,
        time: currentTime,
        lapTime: lapTime
      };
      
      setLaps(prev => [...prev, newLap]);
    }
  };

  const handleSaveWorkout = async () => {
    if (!user?.id) {
      toast({
        title: "Error",
        description: "You must be logged in to save workouts.",
        variant: "destructive"
      });
      return;
    }

    try {
      const lapDetails = laps.map(lap => `Lap ${lap.number}: ${formatTime(lap.lapTime)}`).join(', ');
      const sessionData = {
        userId: user.id,
        name: `${displayName} Session`,
        startTime: startTime?.toISOString() || new Date().toISOString(),
        endTime: new Date().toISOString(),
        totalDuration: Math.floor(elapsedTime / 1000), // Convert milliseconds to seconds
        exercises: [{
          name: displayName,
          sets: [{
            reps: laps.length || 1,
            weight: 0, // Don't use distance as weight for cardio
            completed: true,
            setNumber: 1,
            notes: `Total Time: ${formatTime(elapsedTime)}${distance ? `, Distance: ${distance} miles` : ''}${laps.length > 0 ? `, Laps: ${lapDetails}` : ''}${notes ? `, Notes: ${notes}` : ''}`
          }],
          exerciseId: `standard-${activityName}`
        }],
        isActive: false
      };

      await apiRequest('POST', '/api/workout-sessions', sessionData);

      toast({
        title: "Workout Complete!",
        description: `Your ${activityName} session has been saved.`
      });

      setLocation('/history');
    } catch (error) {
      console.error('Workout save error:', error);
      toast({
        title: "Error",
        description: "Failed to save workout session. Please try again.",
        variant: "destructive"
      });
      // Don't redirect on error, stay on the page
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-card sticky top-0 z-10 border-b border-border">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center space-x-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setLocation('/standard-running/new')}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground">{displayName} Session</h1>
              <p className="text-sm text-muted-foreground">Manual tracking</p>
            </div>
          </div>
        </div>
      </div>
      <div className="p-4 space-y-6">
        {!isCompleted ? (
          <>
            {/* Timer Display */}
            <Card className="bg-gradient-to-r from-blue-500 to-blue-600">
              <CardContent className="p-6 text-center">
                <div className="text-5xl font-bold text-white dark:text-white mb-2 font-mono tracking-wider">
                  {formatTime(elapsedTime)}
                </div>
                <p className="text-white dark:text-white text-opacity-90">
                  {!isActive ? 'Tap to start' : isPaused ? 'Paused' : 'Running...'}
                </p>
              </CardContent>
            </Card>

            {/* Main Control Button */}
            <Card>
              <CardContent className="p-6 text-center">
                <Button 
                  onClick={handleStartStop}
                  size="lg" 
                  className="w-full h-16 text-xl font-semibold"
                  variant={!isActive ? "default" : isPaused ? "default" : "secondary"}
                >
                  {!isActive ? (
                    <>
                      <Play className="w-6 h-6 mr-3" />
                      Start
                    </>
                  ) : isPaused ? (
                    <>
                      <Play className="w-6 h-6 mr-3" />
                      Resume
                    </>
                  ) : (
                    <>
                      <Square className="w-6 h-6 mr-3" />
                      Pause
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Lap Button - only show when active and not paused */}
            {isActive && !isPaused && (
              <Card>
                <CardContent className="p-4">
                  <Button 
                    onClick={handleLap}
                    className="w-full h-12 text-base font-semibold"
                    variant="outline"
                  >
                    <Flag className="w-4 h-4 mr-2" />
                    Lap
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Complete Workout Button - show when timer has been started */}
            {(isActive || isPaused || elapsedTime > 0) && (
              <Card>
                <CardContent className="p-4">
                  <Button 
                    onClick={handleCompleteWorkout}
                    className="w-full h-12 text-base font-semibold"
                    variant="destructive"
                  >
                    <Square className="w-4 h-4 mr-2" />
                    Complete Workout
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Laps List */}
            {laps.length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold mb-3">Laps</h3>
                  <div className="space-y-2">
                    {laps.map((lap) => (
                      <div key={lap.number} className="flex justify-between items-center py-2 border-b border-border last:border-b-0">
                        <span className="font-medium">Lap {lap.number}</span>
                        <span className="font-mono font-bold text-[#ffffff]">
                          {formatTime(lap.lapTime)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <>
            {/* Completion Screen */}
            <Card className="bg-gradient-to-r from-green-500 to-green-600">
              <CardContent className="p-6 text-center">
                <div className="text-3xl font-bold text-white mb-2">
                  Workout Complete!
                </div>
                <div className="text-xl font-mono text-white mb-1">
                  {formatTime(elapsedTime)}
                </div>
                <p className="text-white text-opacity-90">
                  {laps.length > 0 ? `${laps.length} laps recorded` : 'Great job!'}
                </p>
              </CardContent>
            </Card>

            {/* Distance Input - Optional */}
            <Card>
              <CardContent className="p-4">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="distance" className="text-base font-medium">Distance (optional)</Label>
                    <Input
                      id="distance"
                      type="number"
                      step="0.1"
                      placeholder="Enter distance in miles"
                      value={distance}
                      onChange={(e) => setDistance(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="notes" className="text-base font-medium">Notes (optional)</Label>
                    <Input
                      id="notes"
                      placeholder="Add workout notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Laps Summary */}
            {laps.length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold mb-3">Lap Summary</h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {laps.map((lap) => (
                      <div key={lap.number} className="flex justify-between items-center py-2 border-b border-border last:border-b-0">
                        <span className="font-medium">Lap {lap.number}</span>
                        <span className="font-mono font-bold" style={{ color: '#ffffff' }}>
                          {formatTime(lap.lapTime)}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Save Workout Button */}
            <div className="space-y-3">
              <Button
                onClick={handleSaveWorkout}
                className="w-full h-12 text-base font-semibold"
              >
                Save Workout
              </Button>
              <Button
                onClick={() => setLocation('/')}
                className="w-full h-12 text-base font-semibold"
                variant="outline"
              >
                Discard & Go Home
              </Button>
            </div>
          </>
        )}

        {/* Info Card */}
        <Card className="bg-muted/50">
          <CardContent className="p-4">
            <div className="flex items-start space-x-3">
              <MapPin className="w-5 h-5 text-muted-foreground mt-0.5" />
              <div>
                <h4 className="font-medium text-foreground mb-1">Manual Tracking</h4>
                <p className="text-sm text-muted-foreground">
                  Track your workouts with precision timing and lap functionality. 
                  For automatic GPS tracking, consider upgrading to Premium.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StandardRunningSession;