import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, Clock, Route, TrendingUp, X } from "lucide-react";
import { GpsMap } from "./gps-map";
import type { LocationPoint } from "@/hooks/useGeoLocation";

interface WorkoutCompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  workoutData: {
    duration: number;
    distance: number; // in meters
    avgSpeedMph: number;
    maxSpeedMph: number;
    locationHistory: LocationPoint[];
  };
}

export function WorkoutCompletionModal({ 
  isOpen, 
  onClose, 
  workoutData 
}: WorkoutCompletionModalProps) {
  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDistanceInMiles = (meters: number): string => {
    const miles = meters * 0.000621371;
    if (miles < 0.1) {
      return `${Math.round(meters)} ft`;
    }
    return `${miles.toFixed(2)} mi`;
  };

  const formatPace = (distance: number, duration: number): string => {
    if (distance === 0 || duration === 0) return "0:00";
    const miles = distance * 0.000621371;
    const paceMinutesPerMile = duration / 60 / miles;
    const minutes = Math.floor(paceMinutesPerMile);
    const seconds = Math.round((paceMinutesPerMile - minutes) * 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader className="flex flex-row items-center justify-between">
          <DialogTitle className="text-2xl font-bold text-primary">
            Workout Complete! 🎉
          </DialogTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>

        <div className="space-y-6">
          {/* Route Map */}
          <div className="space-y-2">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <Route className="w-5 h-5 text-blue-500" />
              Your Route
            </h3>
            <div className="h-64 rounded-lg overflow-hidden">
              <GpsMap
                locationHistory={workoutData.locationHistory}
                currentLocation={workoutData.locationHistory[workoutData.locationHistory.length - 1] || null}
                isTracking={false}
                className="h-full"
              />
            </div>
          </div>

          {/* Main Stats */}
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="flex items-center justify-center mb-2">
                  <Clock className="w-6 h-6 text-primary" />
                </div>
                <div className="text-3xl font-bold text-primary">
                  {formatDuration(workoutData.duration)}
                </div>
                <div className="text-sm text-muted-foreground">Total Time</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <div className="flex items-center justify-center mb-2">
                  <MapPin className="w-6 h-6 text-accent" />
                </div>
                <div className="text-3xl font-bold text-accent">
                  {formatDistanceInMiles(workoutData.distance)}
                </div>
                <div className="text-sm text-muted-foreground">Distance</div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 text-center">
                <div className="flex items-center justify-center mb-2">
                  <TrendingUp className="w-6 h-6 text-secondary" />
                </div>
                <div className="text-3xl font-bold text-secondary">
                  {workoutData.avgSpeedMph.toFixed(1)} mph
                </div>
                <div className="text-sm text-muted-foreground">Avg Speed</div>
              </CardContent>
            </Card>
          </div>

          {/* Additional Stats */}
          <div className="grid grid-cols-2 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Max Speed</span>
                    <span className="font-semibold">{workoutData.maxSpeedMph.toFixed(1)} mph</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Pace</span>
                    <span className="font-semibold">{formatPace(workoutData.distance, workoutData.duration)} /mi</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">GPS Points</span>
                    <span className="font-semibold">{workoutData.locationHistory.length}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Calories</span>
                    <span className="font-semibold">~{Math.round(workoutData.distance * 0.000621371 * 100)} cal</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Steps</span>
                    <span className="font-semibold">~{Math.round(workoutData.distance * 1.3)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Moving Time</span>
                    <span className="font-semibold">{formatDuration(workoutData.duration)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            <Button 
              onClick={() => {
                onClose();
                // Redirect to history page to view the saved workout
                window.location.href = '/history';
              }}
              className="flex-1"
              size="lg"
            >
              View in History
            </Button>
            <Button 
              variant="outline"
              onClick={onClose}
              className="flex-1"
              size="lg"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}