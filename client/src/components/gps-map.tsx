import { useEffect, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import type { LocationPoint } from '@/hooks/useGeoLocation';

// Leaflet imports
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default markers in Leaflet with Vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface GpsMapProps {
  locationHistory: LocationPoint[];
  currentLocation: LocationPoint | null;
  isTracking: boolean;
  className?: string;
}

export function GpsMap({ locationHistory, currentLocation, isTracking, className = "" }: GpsMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const currentMarkerRef = useRef<L.Marker | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Use first GPS point if available, then current location, then default
    const firstPoint = locationHistory.length > 0 ? locationHistory[0] : null;
    const initialLat = firstPoint?.latitude || currentLocation?.latitude || 37.7749;
    const initialLng = firstPoint?.longitude || currentLocation?.longitude || -122.4194;

    try {
      mapRef.current = L.map(mapContainerRef.current, {
        center: [initialLat, initialLng],
        zoom: (firstPoint || currentLocation) ? 16 : 10, // Zoom in more if we have GPS data
        zoomControl: true,
        attributionControl: true
      });

      // Add tile layer (OpenStreetMap)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(mapRef.current);

      console.log('Map initialized successfully at:', initialLat, initialLng, firstPoint ? '(GPS data)' : currentLocation ? '(user location)' : '(default location)');
      
      // Force map to invalidate size after a brief delay to ensure proper rendering
      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 100);
      
      setIsMapReady(true);
    } catch (error) {
      console.error('Error initializing map:', error);
    }

    // Cleanup function
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        setIsMapReady(false);
      }
    };
  }, [locationHistory.length, currentLocation?.latitude, currentLocation?.longitude]); // Re-initialize when GPS data or user location becomes available

  // Update current location marker
  useEffect(() => {
    if (!mapRef.current || !isMapReady || !currentLocation) return;

    const map = mapRef.current;
    const { latitude, longitude } = currentLocation;

    // Remove existing current location marker
    if (currentMarkerRef.current) {
      map.removeLayer(currentMarkerRef.current);
    }

    // Create custom current location marker
    const currentLocationIcon = L.divIcon({
      className: 'current-location-marker',
      html: `
        <div style="
          width: 20px; 
          height: 20px; 
          background-color: #3b82f6; 
          border: 3px solid white; 
          border-radius: 50%; 
          box-shadow: 0 2px 4px rgba(0,0,0,0.3);
          position: relative;
        ">
          <div style="
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 8px;
            height: 8px;
            background-color: white;
            border-radius: 50%;
          "></div>
        </div>
      `,
      iconSize: [20, 20],
      iconAnchor: [10, 10]
    });

    // Add current location marker
    currentMarkerRef.current = L.marker([latitude, longitude], { 
      icon: currentLocationIcon 
    }).addTo(map);

    // Center map on current location if tracking
    if (isTracking) {
      map.setView([latitude, longitude], map.getZoom());
    }
  }, [currentLocation, isMapReady, isTracking]);

  // Update route path - real-time route drawing
  useEffect(() => {
    if (!mapRef.current || !isMapReady || locationHistory.length < 2) return;

    const map = mapRef.current;

    // Remove existing route
    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
    }

    // Create route coordinates
    const routeCoords: L.LatLngExpression[] = locationHistory.map(point => [
      point.latitude,
      point.longitude
    ]);

    // Create route polyline with live tracking styling
    routeLayerRef.current = L.polyline(routeCoords, {
      color: isTracking ? '#22c55e' : '#3b82f6', // Bright green when tracking, blue when finished
      weight: isTracking ? 5 : 4,
      opacity: 0.9,
      lineJoin: 'round',
      lineCap: 'round'
    }).addTo(map);

    console.log(`Route updated: ${locationHistory.length} points, tracking: ${isTracking}`);

    // Auto-center on latest location when tracking
    if (isTracking && locationHistory.length > 0) {
      const latestPoint = locationHistory[locationHistory.length - 1];
      map.setView([latestPoint.latitude, latestPoint.longitude], map.getZoom(), {
        animate: true,
        duration: 0.5
      });
    }

    // Fit map to full route bounds when workout is finished
    if (!isTracking && locationHistory.length > 1) {
      const bounds = routeLayerRef.current.getBounds();
      map.fitBounds(bounds, { 
        padding: [20, 20],
        animate: true,
        duration: 1.0
      });
    }
  }, [locationHistory.length, isMapReady, isTracking]);

  // Always show the map container, even while loading
  const showLoadingState = !isMapReady && !currentLocation;

  return (
    <Card className={className}>
      <CardContent className="p-0">
        <div className="relative">
          {/* Loading state overlay */}
          {showLoadingState && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-muted rounded-lg">
              <div className="text-center text-muted-foreground">
                <div className="w-12 h-12 mx-auto mb-2 rounded-full bg-muted-foreground/20 flex items-center justify-center">
                  📍
                </div>
                <p className="text-sm">Loading map...</p>
                <p className="text-xs">Allow location access when prompted</p>
              </div>
            </div>
          )}
          
          <div 
            ref={mapContainerRef} 
            className="h-48 w-full rounded-lg overflow-hidden"
            style={{ minHeight: '192px' }}
          />
          
          {/* Map overlay info */}
          {isTracking && isMapReady && (
            <div className="absolute top-2 left-2 bg-red-600/90 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
              <div className="w-2 h-2 bg-red-300 rounded-full animate-pulse"></div>
              Recording Route
            </div>
          )}
          
          {!isTracking && locationHistory.length > 1 && isMapReady && (
            <div className="absolute top-2 left-2 bg-blue-600/90 text-white text-xs px-2 py-1 rounded">
              📍 Route Complete
            </div>
          )}

          {/* GPS accuracy indicator */}
          {currentLocation?.accuracy && isMapReady && (
            <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
              ±{Math.round(currentLocation.accuracy)}m
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}