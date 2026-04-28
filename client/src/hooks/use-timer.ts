import { useState, useEffect, useRef } from "react";

export function useTimer(initialSeconds: number = 0, countUp: boolean = false) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setSeconds(prev => {
          if (countUp) {
            return prev + 1;
          } else {
            return prev > 0 ? prev - 1 : 0;
          }
        });
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, countUp]);

  const start = () => setIsRunning(true);
  const pause = () => setIsRunning(false);
  const reset = () => {
    setSeconds(initialSeconds);
    setIsRunning(false);
  };
  const addTime = (additionalSeconds: number) => {
    setSeconds(prev => prev + additionalSeconds);
  };

  return {
    seconds,
    isRunning,
    start,
    pause,
    reset,
    addTime,
  };
}
