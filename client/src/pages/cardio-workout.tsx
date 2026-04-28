import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ArrowLeft, Play, Square, Timer, MapPin } from "lucide-react";
import { useLocation } from "wouter";
// Removed GpsTracker import - now using direct GPS tracking
import { GpsMap } from "@/components/gps-map";
// Removed WorkoutCompletionModal - using inline results instead
import type { LocationPoint } from "@/hooks/useGeoLocation";
import { useAuth } from "@/hooks/use-auth";

interface CardioWorkoutProps {
  workoutId?: string;
  exerciseName?: string;
}

function CardioWorkout({ workoutId, exerciseName = "Cardio Workout" }: CardioWorkoutProps) {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [isWorkoutActive, setIsWorkoutActive] = useState(false);
  const [workoutStartTime, setWorkoutStartTime] = useState<number | null>(null);
  const [duration, setDuration] = useState(0);
  const [gpsStats, setGpsStats] = useState({
    distance: 0,
    speed: 0,
    duration: 0
  });
  const [locationHistory, setLocationHistory] = useState<LocationPoint[]>([]);
  const [initialLocation, setInitialLocation] = useState<LocationPoint | null>(null);
  const [workoutCompleted, setWorkoutCompleted] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);

  // Get user's current location when page loads
  useEffect(() => {
    if (!navigator.geolocation) return;
    
    console.log('🎯 Getting initial location...');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location: LocationPoint = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed || 0,
          timestamp: Date.now(),
        };
        setInitialLocation(location);
        console.log('📍 Initial location acquired:', {
          lat: location.latitude.toFixed(6),
          lng: location.longitude.toFixed(6),
          accuracy: '±' + (location.accuracy || 0).toFixed(1) + 'm'
        });
      },
      (error) => {
        console.error('🚨 Could not get initial location:', error.message);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 300000, // 5 minutes cache for initial location
      }
    );
  }, []);

  // Update duration every second when workout is active
  useEffect(() => {
    if (!isWorkoutActive || !workoutStartTime) return;

    const interval = setInterval(() => {
      setDuration(Math.floor((Date.now() - workoutStartTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [isWorkoutActive, workoutStartTime]);

  // GPS tracking with interval-based updates
  useEffect(() => {
    if (!isWorkoutActive || !navigator.geolocation) return;

    let intervalId: NodeJS.Timeout;
    
    const trackLocation = () => {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newLocation: LocationPoint = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            speed: position.coords.speed || 0,
            timestamp: Date.now(),
          };
          
          console.log('📍 GPS Update:', {
            lat: newLocation.latitude.toFixed(6),
            lng: newLocation.longitude.toFixed(6),
            speed: (newLocation.speed * 2.237).toFixed(2) + ' mph',
            accuracy: '±' + (newLocation.accuracy || 0).toFixed(1) + 'm'
          });

          setLocationHistory(prev => {
            const lastLocation = prev[prev.length - 1];
            if (lastLocation) {
              const distance = calculateDistance(
                lastLocation.latitude, lastLocation.longitude,
                newLocation.latitude, newLocation.longitude
              );
              console.log(`📏 Distance from last point: ${distance.toFixed(2)}m`);
              // Only add if moved at least 2 meters to reduce GPS noise (better for outdoor tracking)
              if (distance < 2) {
                console.log('🚫 Movement too small, skipping point');
                return prev;
              }
            }
            console.log('✅ Adding GPS point to route');
            return [...prev, newLocation];
          });
        },
        (error) => {
          console.error('🚨 GPS Error:', error.message);
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,    // Longer timeout for better mobile performance
          maximumAge: 5000,  // Allow 5 second cache for better performance away from WiFi
        }
      );
    };

    // Get initial position immediately
    console.log('🎯 Starting GPS tracking...');
    trackLocation();
    
    // Then track every 5 seconds for better mobile/battery performance
    intervalId = setInterval(trackLocation, 5000);

    return () => {
      console.log('🛑 Stopping GPS tracking');
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [isWorkoutActive]);

  // Calculate real-time GPS stats from location history
  useEffect(() => {
    if (locationHistory.length < 2) {
      setGpsStats({ distance: 0, speed: 0, duration: 0 });
      return;
    }

    // Calculate total distance
    let totalDistance = 0;
    for (let i = 1; i < locationHistory.length; i++) {
      const prev = locationHistory[i - 1];
      const current = locationHistory[i];
      totalDistance += calculateDistance(
        prev.latitude, prev.longitude,
        current.latitude, current.longitude
      );
    }

    // Calculate average speed
    const totalTime = (locationHistory[locationHistory.length - 1].timestamp - locationHistory[0].timestamp) / 1000; // seconds
    const avgSpeed = totalTime > 0 ? totalDistance / totalTime : 0; // m/s

    // Get current speed from latest GPS point
    const currentSpeed = locationHistory[locationHistory.length - 1].speed || 0;

    setGpsStats({
      distance: totalDistance,
      speed: Math.max(currentSpeed, avgSpeed), // Use whichever is higher
      duration: totalTime
    });

    console.log('📊 GPS Stats Updated:', {
      distance: `${totalDistance.toFixed(1)}m (${(totalDistance * 0.000621371).toFixed(3)} miles)`,
      avgSpeed: `${(avgSpeed * 2.237).toFixed(2)} mph`,
      currentSpeed: `${(currentSpeed * 2.237).toFixed(2)} mph`,
      points: locationHistory.length,
      time: `${Math.floor(totalTime / 60)}:${Math.floor(totalTime % 60).toString().padStart(2, '0')}`
    });
  }, [locationHistory]);

  // Haversine distance calculation
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const startWorkout = () => {
    setIsWorkoutActive(true);
    setWorkoutStartTime(Date.now());
    setDuration(0);
    setLocationHistory([]); // Reset location history
  };

  const handleFinishWorkoutClick = () => {
    setShowFinishConfirm(true);
  };

  const confirmFinishWorkout = () => {
    setIsWorkoutActive(false);
    
    // Calculate final workout statistics
    const totalDistance = gpsStats.distance; // in meters
    const totalDuration = duration; // in seconds
    const avgSpeed = totalDuration > 0 ? (totalDistance / totalDuration) : 0; // m/s
    const avgSpeedMph = avgSpeed * 2.237; // Convert m/s to mph
    const maxSpeed = Math.max(...locationHistory.map(p => p.speed || 0)) * 2.237; // mph
    
    const workoutData = {
      duration: totalDuration,
      distance: totalDistance,
      avgSpeedMph: avgSpeedMph,
      maxSpeedMph: maxSpeed,
      gpsData: {
        points: locationHistory,
        distance: totalDistance,
        maxSpeed: Math.max(...locationHistory.map(p => p.speed || 0)),
        averageSpeed: avgSpeed
      }
    };
    
    console.log('Workout completed:', workoutData);
    
    // Show results section
    setWorkoutCompleted(true);
    
    // TODO: Save to backend
    // await apiRequest('POST', `/api/workout-sessions/${sessionId}/gps`, workoutData.gpsData);
  };

  // Removed old callback handlers - now using direct GPS tracking

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDistance = (meters: number): string => {
    const miles = meters * 0.000621371;
    if (miles < 0.1) {
      return `${Math.round(meters * 3.28084)} ft`;
    }
    return `${miles.toFixed(2)} mi`;
  };

  const formatDistanceInMiles = (meters: number): string => {
    const miles = meters * 0.000621371;
    if (miles < 0.1) {
      return `${Math.round(meters)} ft`;
    }
    return `${miles.toFixed(2)} mi`;
  };

  const formatSpeed = (metersPerSecond: number): string => {
    const mph = metersPerSecond * 2.237;
    return `${mph.toFixed(1)} mph`;
  };

  const saveWorkout = async () => {
    console.log('Saving workout to history...');
    
    try {
      // Create workout session with GPS data
      const startTime = new Date(workoutStartTime || Date.now());
      const endTime = new Date();
      
      const sessionData = {
        name: exerciseName,
        userId: user?.id,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        isActive: false,
        exercises: [],
        totalDuration: duration,
        hasGpsTracking: true,
        gpsData: {
          points: locationHistory,
          distance: gpsStats.distance,
          maxSpeed: Math.max(...locationHistory.map(p => p.speed || 0)),
          averageSpeed: duration > 0 ? (gpsStats.distance / duration) : 0
        }
      };
      
      const response = await fetch('/api/workout-sessions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(sessionData)
      });
      
      if (!response.ok) throw new Error('Failed to save workout');
      
      console.log('Workout saved successfully');
      setLocation('/home');
    } catch (error) {
      console.error('Failed to save workout:', error);
      // Still navigate to home even if save fails
      setLocation('/home');
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => setLocation('/home')}
        >
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold">{exerciseName}</h1>
          <div className="flex items-center gap-2">
            <Badge variant={isWorkoutActive ? "default" : "secondary"}>
              {isWorkoutActive ? "Active" : "Ready"}
            </Badge>
            <MapPin className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">GPS Enabled</span>
          </div>
        </div>
      </div>
      {/* Workout Stats */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Timer className="w-5 h-5" />
            Workout Stats
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-[#eb00ff]">
                {formatDuration(duration)}
              </div>
              <div className="text-xs text-muted-foreground">Duration</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-accent">
                {formatDistance(gpsStats.distance)}
              </div>
              <div className="text-xs text-muted-foreground">Distance</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-secondary">
                {formatSpeed(gpsStats.speed)}
              </div>
              <div className="text-xs text-muted-foreground">Speed</div>
            </div>
          </div>
        </CardContent>
      </Card>
      {/* GPS Map View */}
      <GpsMap
        locationHistory={locationHistory}
        currentLocation={locationHistory[locationHistory.length - 1] || initialLocation}
        isTracking={isWorkoutActive}
      />
      {/* Live GPS Statistics */}
      {isWorkoutActive && locationHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MapPin className="w-5 h-5 text-green-500" />
              Live GPS Tracking
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <div className="text-lg font-bold text-secondary">
                  {(gpsStats.speed * 2.237).toFixed(1)} mph
                </div>
                <div className="text-xs text-muted-foreground">Current Speed</div>
              </div>
              <div className="space-y-1">
                <div className="text-lg font-bold text-accent">
                  {locationHistory.length} points
                </div>
                <div className="text-xs text-muted-foreground">GPS Updates</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      {/* Workout Controls */}
      {!workoutCompleted && (
        <Card>
          <CardContent className="p-6">
            <div className="flex gap-4">
              {!isWorkoutActive ? (
                <Button 
                  onClick={startWorkout} 
                  className="flex-1"
                  size="lg"
                >
                  <Play className="w-5 h-5 mr-2" />
                  Start Workout
                </Button>
              ) : (
                <Button 
                  onClick={handleFinishWorkoutClick}
                  variant="destructive" 
                  className="flex-1"
                  size="lg"
                >
                  <Square className="w-5 h-5 mr-2" />
                  Finish Workout
                </Button>
              )}
            </div>

          {isWorkoutActive && (
            <div className="mt-4 p-4 bg-muted rounded-lg">
              <div className="text-center space-y-2">
                <div className="text-lg font-semibold">Workout in Progress</div>
                <div className="text-sm text-muted-foreground">
                  GPS tracking is recording your route and performance metrics
                </div>
                <div className="flex justify-center items-center gap-2">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  <span className="text-xs">Recording</span>
                </div>
              </div>
            </div>
          )}
          </CardContent>
        </Card>
      )}
      {/* Workout Summary */}
      {!isWorkoutActive && !workoutCompleted && locationHistory.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Workout Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Primary Stats */}
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-primary">
                    {formatDuration(duration)}
                  </div>
                  <div className="text-xs text-muted-foreground">Total Time</div>
                </div>
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-accent">
                    {formatDistanceInMiles(gpsStats.distance)}
                  </div>
                  <div className="text-xs text-muted-foreground">Distance</div>
                </div>
                <div className="space-y-1">
                  <div className="text-2xl font-bold text-secondary">
                    {duration > 0 ? ((gpsStats.distance / duration) * 2.237).toFixed(1) : "0.0"} mph
                  </div>
                  <div className="text-xs text-muted-foreground">Avg Speed</div>
                </div>
              </div>
              
              {/* Additional Stats */}
              <div className="grid grid-cols-2 gap-4 pt-4 border-t text-sm">
                <div className="space-y-1">
                  <div className="font-medium">Route Details</div>
                  <div>GPS Points: {locationHistory.length}</div>
                  <div>Avg Accuracy: ±{Math.round(locationHistory.reduce((sum, p) => sum + (p.accuracy || 0), 0) / locationHistory.length)}m</div>
                </div>
                <div className="space-y-1">
                  <div className="font-medium">Performance</div>
                  <div>Max Speed: {(Math.max(...locationHistory.map(p => p.speed || 0)) * 2.237).toFixed(1)} mph</div>
                  <div>Pace: {gpsStats.distance > 0 ? ((duration / 60) / (gpsStats.distance * 0.000621371)).toFixed(1) : "0"} min/mile</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      {/* Workout Results Section */}
      {workoutCompleted && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl text-center text-primary">
                Workout Complete! 🎉
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 text-center mb-6">
                <div>
                  <div className="text-3xl font-bold text-primary">
                    {formatDuration(duration)}
                  </div>
                  <div className="text-sm text-muted-foreground">Total Time</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-accent">
                    {formatDistanceInMiles(gpsStats.distance)}
                  </div>
                  <div className="text-sm text-muted-foreground">Distance</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-secondary">
                    {(gpsStats.speed * 2.237).toFixed(1)} mph
                  </div>
                  <div className="text-sm text-muted-foreground">Avg Speed</div>
                </div>
              </div>
              
              <div className="flex gap-3">
                <Button 
                  onClick={saveWorkout}
                  className="flex-1"
                  size="lg"
                >
                  Save Workout
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => setLocation('/home')}
                  className="flex-1"
                  size="lg"
                >
                  Back to Home
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Finish Workout Confirmation Dialog */}
      <AlertDialog open={showFinishConfirm} onOpenChange={setShowFinishConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Finish Workout?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to finish your cardio workout? This will stop GPS tracking and save your route data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setShowFinishConfirm(false);
                confirmFinishWorkout();
              }}
              className="bg-purple-500 hover:bg-purple-600 text-white"
              data-testid="confirm-finish-cardio"
            >
              Finish Workout
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default CardioWorkout;