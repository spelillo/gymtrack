import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Play, Timer, MapPin, Zap, Activity, Footprints } from 'lucide-react';

// Custom running icon using your SVG path
const RunningIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M13 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4Zm-1.5 5.5l2.5 2.5-1.5 3.5 3 2.5v5h-2v-4l-2.5-2-2 4H7l2.5-5-2.5-2.5L4 9V7l4 1.5 3.5-1Zm-5 10a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z"/>
  </svg>
);

const StandardRunning = () => {
  const [location, setLocation] = useLocation();
  
  const runningOptions = [
    {
      id: 'running',
      name: 'Running',
      description: 'Track your runs with manual time and distance entry',
      icon: <RunningIcon className="w-8 h-8 text-white" />,
      color: 'from-red-500 to-red-600'
    },
    {
      id: 'jogging',
      name: 'Jogging',
      description: 'Track your jogs with manual time and distance entry',
      icon: <RunningIcon className="w-8 h-8 text-white" />,
      color: 'from-orange-500 to-orange-600'
    },
    {
      id: 'walking',
      name: 'Walking',
      description: 'Track your walks with manual time and distance entry',
      icon: <RunningIcon className="w-8 h-8 text-white" />,
      color: 'from-blue-500 to-blue-600'
    }
  ];

  const handleActivitySelect = (activityId: string) => {
    setLocation(`/standard-running/${activityId}/new`);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-card sticky top-0 z-10 border-b border-border">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center space-x-3">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setLocation('/')}
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground">Choose Activity</h1>
              <p className="text-sm text-muted-foreground">Manual tracking without GPS</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {runningOptions.map((option) => (
          <Card 
            key={option.id}
            className={`bg-gradient-to-r ${option.color} card-shadow cursor-pointer hover:shadow-lg transition-all`}
            onClick={() => handleActivitySelect(option.id)}
          >
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="bg-white bg-opacity-20 rounded-lg p-3 mr-4">
                  {option.icon}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-white mb-1">{option.name}</h3>
                  <p className="text-sm text-white text-opacity-90">{option.description}</p>
                </div>
                <Play className="w-6 h-6 text-white" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="p-4">
        <div className="bg-muted/50 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <MapPin className="w-5 h-5 text-muted-foreground mt-0.5" />
            <div>
              <h4 className="font-medium text-foreground mb-1">Manual Tracking</h4>
              <p className="text-sm text-muted-foreground">
                Track your workouts by manually entering time, distance, and other metrics. 
                For GPS tracking with automatic distance and pace calculation, upgrade to Premium.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StandardRunning;