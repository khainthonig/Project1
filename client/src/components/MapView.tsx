import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Layers, LocateFixed } from 'lucide-react';
import { type Place, CATEGORY_LABELS } from '../types';

interface MapViewProps {
  places: Place[];
  heightClass?: string;
  onUserLocationChange?: (coords: { lat: number; lng: number } | null) => void;
  selectedBranchId?: string;
  onSelectBranch?: (branchId: string) => void;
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

export function MapView({
  places,
  heightClass = 'h-[480px]',
  onUserLocationChange,
  selectedBranchId,
  onSelectBranch,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const [mapStyle, setMapStyle] = useState<'street' | 'satellite'>('street');
  const [tracking, setTracking] = useState(false);
  const [locating, setLocating] = useState(false);
  const [pickingLocation, setPickingLocation] = useState(false);
  const [locationNote, setLocationNote] = useState('');
  const [locationError, setLocationError] = useState('');

  // Khởi tạo bản đồ 1 lần
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView(HANOI_CENTER, 13);
    mapRef.current = map;

    const baseGroup = L.layerGroup([
      L.tileLayer(TILE_LAYERS.street.url, {
        attribution: TILE_LAYERS.street.attribution,
        maxZoom: 18,
      }),
    ]).addTo(map);
    tileLayerRef.current = baseGroup;
    userLayerRef.current = L.layerGroup().addTo(map);

    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      userLayerRef.current = null;
    };
  }, []);

  // Chuyển đổi giữa Bản đồ đường phố (OSM) và Vệ tinh (Google Hybrid)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }

    const cfg = TILE_LAYERS[mapStyle];
    const layer = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
      ...(cfg.subdomains ? { subdomains: [...cfg.subdomains] } : {}),
    });
    tileLayerRef.current = L.layerGroup([layer]).addTo(map);
  }, [mapStyle]);

  // Cập nhật các điểm ghim địa điểm
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markersLayer = L.layerGroup().addTo(map);
    const coords: [number, number][] = [];

    places.forEach((place) => {
      const branchesWithCoords = (place.branches || []).filter(
        (b) => b.latitude != null && b.longitude != null
      );

      if (branchesWithCoords.length > 0) {
        branchesWithCoords.forEach((branch) => {
          const lat = branch.latitude!;
          const lng = branch.longitude!;
          const isSelected = Boolean(
            selectedBranchId && branch.id === selectedBranchId
          );
          coords.push([lat, lng]);

          const marker = L.circleMarker([lat, lng], {
            radius: isSelected ? 11 : 9,
            fillColor: isSelected ? '#b45309' : '#d97706',
            color: '#ffffff',
            weight: isSelected ? 3 : 2.5,
            opacity: 1,
            fillOpacity: 0.95,
          });

          const showBranchLabel =
            branchesWithCoords.length > 1 || branch.name !== 'Cơ sở chính';
          const branchLine = showBranchLabel
            ? `<div style="font-size:12px;color:#b45309;font-weight:600;margin-top:2px">${branch.name}</div>`
            : '';
          const linkHtml = onSelectBranch
            ? ''
            : `<a href="/places/${place.slug}?branch=${encodeURIComponent(
                branch.id
              )}" style="color:#d97706;font-size:12px;font-weight:600">Xem chi tiết &rarr;</a>`;

          marker.bindPopup(
            `<div style="min-width:180px">
              <strong>${place.name}</strong>
              ${branchLine}
              <div style="color:#666;font-size:12px;margin-top:2px">${CATEGORY_LABELS[place.category]} · ${branch.district}</div>
              <div style="color:#555;font-size:11px;margin:2px 0 4px">${branch.address}</div>
              ${linkHtml}
            </div>`
          );

          if (onSelectBranch) {
            marker.on('click', () => onSelectBranch(branch.id));
          }
          marker.addTo(markersLayer);
        });
        return;
      }

      if (place.latitude != null && place.longitude != null) {
        coords.push([place.latitude, place.longitude]);
        const marker = L.circleMarker([place.latitude, place.longitude], {
          radius: 9,
          fillColor: '#d97706',
          color: '#ffffff',
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.95,
        });

        marker.bindPopup(
          `<div style="min-width:170px">
            <strong>${place.name}</strong><br/>
            <span style="color:#666;font-size:12px">${CATEGORY_LABELS[place.category]} · ${place.district}</span><br/>
            <a href="/places/${place.slug}" style="color:#d97706;font-size:12px;font-weight:600">Xem chi tiết &rarr;</a>
          </div>`
        );
        marker.addTo(markersLayer);
      }
    });

    if (!tracking) {
      if (coords.length === 1) {
        map.setView(coords[0], 16);
      } else if (coords.length > 1) {
        map.fitBounds(coords, { padding: [40, 40] });
      } else {
        map.setView(HANOI_CENTER, 13);
      }
    }

    return () => {
      markersLayer.remove();
    };
  }, [places, tracking, selectedBranchId, onSelectBranch]);

  const renderUserLocation = (
    latitude: number,
    longitude: number,
    accuracy?: number
  ) => {
    const map = mapRef.current;
    const layer = userLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    if (accuracy && accuracy > 0) {
      L.circle([latitude, longitude], {
        radius: accuracy,
        color: '#2563eb',
        fillColor: '#3b82f6',
        fillOpacity: 0.12,
        weight: 1,
      }).addTo(layer);
    }

    const accuracyText =
      accuracy && accuracy > 0
        ? accuracy >= 1000
          ? `Sai số ~${(accuracy / 1000).toFixed(1)} km (định vị theo IP/mạng)`
          : `Sai số ~${Math.round(accuracy)} m`
        : 'Vị trí bạn đã chọn';

    L.circleMarker([latitude, longitude], {
      radius: 8,
      fillColor: '#2563eb',
      color: '#ffffff',
      weight: 3,
      opacity: 1,
      fillOpacity: 1,
    })
      .bindPopup(
        `<strong>Vị trí của bạn</strong><br/><span style="color:#666;font-size:12px">${accuracyText}</span>`
      )
      .addTo(layer)
      .openPopup();
  };

  // Cho phép click bản đồ để chọn vị trí thủ công khi bật chế độ chọn
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickingLocation) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      stopTracking();
      renderUserLocation(e.latlng.lat, e.latlng.lng);
      onUserLocationChange?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      setTracking(true);
      setPickingLocation(false);
      setLocationNote('Đã ghim vị trí thủ công trên bản đồ.');
    };

    map.getContainer().style.cursor = 'crosshair';
    map.on('click', handleMapClick);

    return () => {
      map.getContainer().style.cursor = '';
      map.off('click', handleMapClick);
    };
  }, [pickingLocation]);

  const stopTracking = () => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    userLayerRef.current?.clearLayers();
    onUserLocationChange?.(null);
    setTracking(false);
    setLocating(false);
    setLocationNote('');
  };

  const handleToggleLocation = () => {
    setLocationError('');
    setLocationNote('');
    setPickingLocation(false);

    if (tracking) {
      stopTracking();
      return;
    }

    if (!('geolocation' in navigator)) {
      setLocationError('Trình duyệt của bạn không hỗ trợ định vị GPS.');
      return;
    }

    setLocating(true);
    let bestAccuracy = Infinity;

    const handlePositionSuccess = (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy } = pos.coords;
      const map = mapRef.current;
      if (!map) return;

      // Chỉ cập nhật nếu tọa độ mới chính xác hơn (hoặc chưa có tọa độ nào)
      if (accuracy <= bestAccuracy || bestAccuracy === Infinity) {
        bestAccuracy = accuracy;
        renderUserLocation(latitude, longitude, accuracy);
        onUserLocationChange?.({ lat: latitude, lng: longitude });
        map.setView([latitude, longitude], accuracy > 1000 ? 13 : 16);

        if (accuracy > 500) {
          setLocationNote(
            `Đang định vị theo mạng/IP (sai số ~${
              accuracy >= 1000
                ? `${(accuracy / 1000).toFixed(1)} km`
                : `${Math.round(accuracy)} m`
            }). Đang chờ tín hiệu chính xác hơn hoặc bạn có thể bấm "Chọn trên bản đồ".`
          );
        } else {
          setLocationNote('');
        }
      }

      setLocating(false);
      setTracking(true);
    };

    const handlePositionError = (err: GeolocationPositionError) => {
      setLocating(false);
      setTracking(false);
      if (err.code === err.PERMISSION_DENIED) {
        setLocationError('Bạn đã từ chối quyền truy cập vị trí trên trình duyệt.');
      } else {
        setLocationError('Không thể lấy vị trí hiện tại. Vui lòng thử lại.');
      }
    };

    // Thử thêm một lượt với enableHighAccuracy: false (một số trình duyệt desktop trả về Wi-Fi/OS location tốt hơn)
    navigator.geolocation.getCurrentPosition(
      handlePositionSuccess,
      () => {},
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
    );

    watchIdRef.current = navigator.geolocation.watchPosition(
      handlePositionSuccess,
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 30000,
        timeout: 15000,
      }
    );
  };

  return (
    <div className="relative isolate z-0">
      <div
        ref={containerRef}
        className={`w-full overflow-hidden rounded-2xl border border-stone-200 dark:border-stone-800 ${heightClass}`}
      />

      {/* Bộ điều khiển góc trên phải */}
      <div className="absolute top-3 right-3 z-[400] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setLocationError('');
            setPickingLocation((prev) => !prev);
          }}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-md backdrop-blur-xs transition ${
            pickingLocation
              ? 'border-amber-500 bg-amber-600 text-white'
              : 'border-stone-200/90 bg-white/95 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900/95 dark:text-stone-200 dark:hover:bg-stone-800'
          }`}
          title="Nhấn rồi click lên bản đồ để chọn vị trí chính xác"
        >
          {pickingLocation ? 'Click lên bản đồ...' : 'Chọn trên bản đồ'}
        </button>

        <button
          type="button"
          onClick={handleToggleLocation}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-md backdrop-blur-xs transition ${
            tracking
              ? 'border-blue-500 bg-blue-600 text-white'
              : 'border-stone-200/90 bg-white/95 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900/95 dark:text-stone-200 dark:hover:bg-stone-800'
          }`}
          title="Theo dõi vị trí hiện tại theo thời gian thực"
        >
          <LocateFixed className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
          {locating
            ? 'Đang định vị...'
            : tracking
              ? 'Đang theo dõi vị trí'
              : 'Vị trí của tôi'}
        </button>

        <div className="inline-flex items-center gap-1 rounded-xl border border-stone-200/90 bg-white/95 p-1 shadow-md backdrop-blur-xs dark:border-stone-700 dark:bg-stone-900/95">
          <Layers className="ml-1.5 h-3.5 w-3.5 text-stone-500 dark:text-stone-400" />
          <button
            type="button"
            onClick={() => setMapStyle('street')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              mapStyle === 'street'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            Bản đồ
          </button>
          <button
            type="button"
            onClick={() => setMapStyle('satellite')}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              mapStyle === 'satellite'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            Vệ tinh
          </button>
        </div>
      </div>

      {(locationError || locationNote) && (
        <div
          className={`absolute right-3 bottom-3 left-3 z-[400] rounded-xl border px-3.5 py-2 text-xs font-medium shadow-md sm:left-auto ${
            locationError
              ? 'border-rose-200 bg-rose-50/95 text-rose-700 dark:border-rose-900 dark:bg-rose-950/95 dark:text-rose-200'
              : 'border-amber-200 bg-amber-50/95 text-amber-800 dark:border-amber-900 dark:bg-amber-950/95 dark:text-amber-200'
          }`}
        >
          {locationError || locationNote}
        </div>
      )}
    </div>
  );
}
