import { useState, useEffect, useCallback } from 'react';

export interface LocationPoint {
  latitude: number;
  longitude: number;
  timestamp: number;
  accuracy?: number;
  altitude?: number;
  speed?: number;
}

export interface LocationStats {
  distance: number; // in meters
  averageSpeed: number; // in m/s
  maxSpeed: number; // in m/s
  currentSpeed: number; // in m/s
}

interface UseGeoLocationReturn {
  currentLocation: LocationPoint | null;
  locationHistory: LocationPoint[];
  stats: LocationStats;
  isTracking: boolean;
  error: string | null;
  startTracking: () => void;
  stopTracking: () => void;
  resetTracking: () => void;
  isSupported: boolean;
}

export function useGeoLocation(): UseGeoLocationReturn {
  const [currentLocation, setCurrentLocation] = useState<LocationPoint | null>(null);
  const [locationHistory, setLocationHistory] = useState<LocationPoint[]>([]);
  const [isTracking, setIsTracking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [watchId, setWatchId] = useState<number | null>(null);

  const isSupported = 'geolocation' in navigator;

  // Calculate distance between two points using Haversine formula
  const calculateDistance = useCallback((lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }, []);

  // Calculate statistics from location history
  const stats: LocationStats = {
    distance: locationHistory.length < 2 ? 0 : locationHistory.reduce((total, point, index) => {
      if (index === 0) return 0;
      const prev = locationHistory[index - 1];
      return total + calculateDistance(prev.latitude, prev.longitude, point.latitude, point.longitude);
    }, 0),
    
    averageSpeed: locationHistory.length < 2 ? 0 : (() => {
      const totalTime = (locationHistory[locationHistory.length - 1]?.timestamp - locationHistory[0]?.timestamp) / 1000;
      const totalDistance = locationHistory.reduce((total, point, index) => {
        if (index === 0) return 0;
        const prev = locationHistory[index - 1];
        return total + calculateDistance(prev.latitude, prev.longitude, point.latitude, point.longitude);
      }, 0);
      return totalTime > 0 ? totalDistance / totalTime : 0;
    })(),
    
    maxSpeed: locationHistory.reduce((max, point) => {
      return Math.max(max, point.speed || 0);
    }, 0),
    
    currentSpeed: currentLocation?.speed || 0
  };

  const startTracking = useCallback(() => {
    if (!isSupported) {
      setError('Geolocation is not supported by this browser');
      return;
    }

    setError(null);
    setIsTracking(true);

    const options: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 15000,        // Increased timeout
      maximumAge: 2000       // More frequent updates - 2 seconds max age
    };

    const successCallback = (position: GeolocationPosition) => {
      const locationPoint: LocationPoint = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timestamp: Date.now(),
        accuracy: position.coords.accuracy,
        altitude: position.coords.altitude || undefined,
        speed: position.coords.speed || 0  // Ensure speed is always a number
      };

      console.log('GPS Update:', {
        lat: locationPoint.latitude.toFixed(6),
        lng: locationPoint.longitude.toFixed(6),
        speed: (locationPoint.speed || 0).toFixed(2),
        accuracy: (locationPoint.accuracy || 0).toFixed(1)
      });

      setCurrentLocation(locationPoint);
      
      // Only add to history if position has actually changed (avoid duplicates)
      setLocationHistory(prev => {
        const lastPoint = prev[prev.length - 1];
        if (lastPoint) {
          const distance = calculateDistance(
            lastPoint.latitude, lastPoint.longitude,
            locationPoint.latitude, locationPoint.longitude
          );
          // Only add if we've moved at least 2 meters (reduces noise)
          if (distance < 2) {
            return prev;
          }
        }
        return [...prev, locationPoint];
      });
    };

    const errorCallback = (error: GeolocationPositionError) => {
      let errorMessage = 'Unknown location error';
      switch (error.code) {
        case error.PERMISSION_DENIED:
          errorMessage = 'Location access denied by user';
          break;
        case error.POSITION_UNAVAILABLE:
          errorMessage = 'Location information unavailable';
          break;
        case error.TIMEOUT:
          errorMessage = 'Location request timed out';
          break;
      }
      setError(errorMessage);
      setIsTracking(false);
    };

    const id = navigator.geolocation.watchPosition(successCallback, errorCallback, options);
    setWatchId(id);
  }, [isSupported]);

  const stopTracking = useCallback(() => {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
    }
    setIsTracking(false);
  }, [watchId]);

  const resetTracking = useCallback(() => {
    stopTracking();
    setCurrentLocation(null);
    setLocationHistory([]);
    setError(null);
  }, [stopTracking]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [watchId]);

  return {
    currentLocation,
    locationHistory,
    stats,
    isTracking,
    error,
    startTracking,
    stopTracking,
    resetTracking,
    isSupported
  };
}