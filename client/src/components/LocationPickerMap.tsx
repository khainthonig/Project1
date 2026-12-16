import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers } from 'lucide-react';

interface LocationPickerMapProps {
  latitude?: number;
  longitude?: number;
  onChange: (lat: number, lng: number) => void;
}

const HANOI_CENTER: [number, number] = [21.0285, 105.8542];

const TILE_LAYERS = {
  street: {
    url: 'https://tile.openstreetmap.de/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    subdomains: undefined,
    maxZoom: 19,
  },
  satellite: {
    url: 'https://mt{s}.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps',
    subdomains: ['0', '1', '2', '3'],
    maxZoom: 20,
  },
} as const;

export function LocationPickerMap({
  latitude,
  longitude,
  onChange,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.LayerGroup | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [mapStyle, setMapStyle] = useState<'street' | 'satellite'>('street');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude != null && longitude != null
        ? [latitude, longitude]
        : HANOI_CENTER;

    const map = L.map(containerRef.current).setView(
      initialCenter,
      latitude != null ? 16 : 13
    );
    mapRef.current = map;

    tileLayerRef.current = L.layerGroup([
      L.tileLayer(TILE_LAYERS.street.url, {
        attribution: TILE_LAYERS.street.attribution,
        maxZoom: 18,
      }),
    ]).addTo(map);

    map.getContainer().style.cursor = 'crosshair';
    map.on('click', (e: L.LeafletMouseEvent) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      onChangeRef.current(lat, lng);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    tileLayerRef.current?.remove();
    const cfg = TILE_LAYERS[mapStyle];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
      ...(cfg.subdomains ? { subdomains: [...cfg.subdomains] } : {}),
    });
    tileLayerRef.current = L.layerGroup([layer]).addTo(map);
  }, [mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }

    if (
      latitude != null &&
      longitude != null &&
      !Number.isNaN(latitude) &&
      !Number.isNaN(longitude)
    ) {
      markerRef.current = L.circleMarker([latitude, longitude], {
        radius: 10,
        fillColor: '#d97706',
        color: '#ffffff',
        weight: 3,
        opacity: 1,
        fillOpacity: 0.95,
      })
        .bindPopup(`Vị trí đã chọn: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`)
        .addTo(map);

      map.setView([latitude, longitude], Math.max(map.getZoom(), 15));
    }
  }, [latitude, longitude]);

  return (
    <div className="relative isolate z-0">
      <div
        ref={containerRef}
        className="h-[260px] w-full overflow-hidden rounded-xl border border-stone-200 dark:border-stone-700"
      />
      <div className="absolute top-2.5 right-2.5 z-[400] inline-flex items-center gap-1 rounded-xl border border-stone-200/90 bg-white/95 p-1 shadow-md backdrop-blur-xs dark:border-stone-700 dark:bg-stone-900/95">
        <Layers className="ml-1.5 h-3.5 w-3.5 text-stone-500" />
        <button
          type="button"
          onClick={() => setMapStyle('street')}
          className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
            mapStyle === 'street'
              ? 'bg-amber-600 text-white'
              : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300'
          }`}
        >
          Bản đồ
        </button>
        <button
          type="button"
          onClick={() => setMapStyle('satellite')}
          className={`rounded-lg px-2 py-1 text-xs font-semibold transition ${
            mapStyle === 'satellite'
              ? 'bg-amber-600 text-white'
              : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300'
          }`}
        >
          Vệ tinh
        </button>
      </div>
    </div>
  );
}
