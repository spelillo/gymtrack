import { useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTimer } from "@/hooks/use-timer";

interface TimerProps {
  isActive: boolean;
  onComplete?: () => void;
  initialSeconds?: number;
  title?: string;
}

export default function Timer({ isActive, onComplete, initialSeconds = 180, title = "Rest Timer" }: TimerProps) {
  const { seconds, isRunning, start, pause, reset, addTime } = useTimer(initialSeconds);

  useEffect(() => {
    if (isActive && !isRunning) {
      start();
    } else if (!isActive && isRunning) {
      pause();
    }
  }, [isActive, isRunning, start, pause]);

  useEffect(() => {
    if (seconds === 0 && onComplete) {
      onComplete();
    }
  }, [seconds, onComplete]);

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isActive) return null;

  return (
    <Card className="bg-accent card-shadow">
      <CardContent className="p-6 text-center">
        <h3 className="text-xl font-bold text-accent-foreground mb-2">{title}</h3>
        <div className="text-4xl font-bold text-accent-foreground mb-4">
          {formatTime(seconds)}
        </div>
        <div className="flex justify-center space-x-4">
          <Button 
            onClick={pause}
            className="bg-accent-foreground text-accent hover:bg-accent-foreground/90"
          >
            Skip
          </Button>
          <Button 
            onClick={() => addTime(30)}
            className="bg-accent-foreground text-accent hover:bg-accent-foreground/90"
          >
            +30s
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
