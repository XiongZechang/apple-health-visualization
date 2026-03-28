import { useEffect, useRef } from "react";
import L from "leaflet";
import type { RouteTrack } from "@apple-health/shared";

interface RouteMapProps {
  route: RouteTrack | null;
}

export function RouteMap({ route }: RouteMapProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    mapRef.current = L.map(containerRef.current, {
      zoomControl: false
    }).setView([39.9, 116.39], 12);
  }, []);

  useEffect(() => {
    if (!mapRef.current) {
      return;
    }

    mapRef.current.eachLayer((layer) => {
      if (layer instanceof L.Polyline) {
        layer.remove();
      }
    });

    if (!route || route.samples.length === 0) {
      return;
    }

    const points = route.samples.map((sample) => [sample.lat, sample.lon] as [number, number]);
    const polyline = L.polyline(points, {
      color: "#2d8f85",
      weight: 4
    }).addTo(mapRef.current);

    mapRef.current.fitBounds(polyline.getBounds(), {
      padding: [20, 20]
    });
  }, [route]);

  return <div className="h-80 w-full overflow-hidden rounded-3xl" ref={containerRef} />;
}
