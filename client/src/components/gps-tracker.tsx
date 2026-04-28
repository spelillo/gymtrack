import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Play, Square, RotateCcw, Zap, Timer } from "lucide-react";
import { useGeoLocation, type LocationPoint } from "@/hooks/useGeoLocation";

interface GpsTrackerProps {
  onLocationUpdate?: (location: LocationPoint) => void;
  onStatsUpdate?: (stats: { distance: number; speed: number; duration: number }) => void;
  isWorkoutActive?: boolean;
}

export function GpsTracker({ onLocationUpdate, onStatsUpdate, isWorkoutActive }: GpsTrackerProps) {
  const {
    currentLocation,
    locationHistory,
    stats,
    isTracking,
    error,
    startTracking,
    stopTracking,
    resetTracking,
    isSupported
  } = useGeoLocation();

  // Format distance for display
  const formatDistance = (meters: number): string => {
    if (meters < 1000) {
      return `${Math.round(meters)}m`;
    }
    return `${(meters / 1000).toFixed(2)}km`;
  };

  // Format speed for display
  const formatSpeed = (metersPerSecond: number): string => {
    const kmh = metersPerSecond * 3.6;
    return `${kmh.toFixed(1)} km/h`;
  };

  // Format duration
  const formatDuration = (startTime: number, endTime: number): string => {
    const seconds = Math.floor((endTime - startTime) / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
    }
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
  };

  // Calculate workout duration
  const workoutDuration = locationHistory.length > 0 
    ? Date.now() - locationHistory[0].timestamp
    : 0;

  // Call callbacks when data updates - with proper memoization
  useEffect(() => {
    if (currentLocation && onLocationUpdate) {
      onLocationUpdate(currentLocation);
    }
  }, [currentLocation, onLocationUpdate]);

  useEffect(() => {
    if (onStatsUpdate && locationHistory.length > 0) {
      onStatsUpdate({
        distance: stats.distance,
        speed: stats.currentSpeed,
        duration: workoutDuration
      });
    }
  }, [onStatsUpdate, stats.distance, stats.currentSpeed, workoutDuration, locationHistory.length]);

  if (!isSupported) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="text-center text-muted-foreground">
            <MapPin className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>GPS tracking is not supported on this device</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5" />
          GPS Tracking
          {isTracking && <Badge variant="secondary" className="bg-green-100 text-green-800">Active</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="p-3 bg-red-50 text-red-800 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Control buttons */}
        <div className="flex gap-2">
          {!isTracking ? (
            <Button 
              onClick={startTracking} 
              className="flex-1"
              disabled={isWorkoutActive && !isTracking}
            >
              <Play className="w-4 h-4 mr-2" />
              Start Tracking
            </Button>
          ) : (
            <Button 
              onClick={stopTracking} 
              variant="destructive" 
              className="flex-1"
            >
              <Square className="w-4 h-4 mr-2" />
              Stop Tracking
            </Button>
          )}
          
          <Button 
            onClick={resetTracking} 
            variant="outline"
            disabled={isTracking}
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>

        {/* Current location info */}
        {currentLocation && (
          <div className="space-y-2">
            <div className="text-sm text-muted-foreground">Current Location</div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>Lat: {currentLocation.latitude.toFixed(6)}</div>
              <div>Lng: {currentLocation.longitude.toFixed(6)}</div>
              {currentLocation.accuracy && (
                <div className="col-span-2">Accuracy: ±{Math.round(currentLocation.accuracy)}m</div>
              )}
            </div>
          </div>
        )}

        {/* Stats display */}
        {locationHistory.length > 1 && (
          <div className="space-y-3">
            <div className="text-sm text-muted-foreground">Workout Stats</div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">
                  {formatDistance(stats.distance)}
                </div>
                <div className="text-xs text-muted-foreground">Distance</div>
              </div>
              
              <div className="text-center">
                <div className="text-2xl font-bold text-accent">
                  {formatSpeed(stats.currentSpeed)}
                </div>
                <div className="text-xs text-muted-foreground">Current Speed</div>
              </div>
              
              <div className="text-center">
                <div className="text-lg font-semibold">
                  {formatSpeed(stats.averageSpeed)}
                </div>
                <div className="text-xs text-muted-foreground">Avg Speed</div>
              </div>
              
              <div className="text-center">
                <div className="text-lg font-semibold flex items-center justify-center gap-1">
                  <Timer className="w-4 h-4" />
                  {formatDuration(locationHistory[0].timestamp, Date.now())}
                </div>
                <div className="text-xs text-muted-foreground">Duration</div>
              </div>
            </div>

            {/* Max speed */}
            {stats.maxSpeed > 0 && (
              <div className="text-center p-2 bg-muted rounded-lg">
                <div className="flex items-center justify-center gap-1 text-sm">
                  <Zap className="w-4 h-4 text-yellow-600" />
                  <span>Max Speed: {formatSpeed(stats.maxSpeed)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tracking points count */}
        {isTracking && (
          <div className="text-xs text-center text-muted-foreground">
            {locationHistory.length} GPS points recorded
          </div>
        )}
      </CardContent>
    </Card>
  );
}