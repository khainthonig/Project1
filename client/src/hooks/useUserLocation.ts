import { useCallback, useEffect, useRef, useState } from 'react';

export interface UserCoords {
  lat: number;
  lng: number;
}

interface StoredLocation extends UserCoords {
  address?: string | null;
  updatedAt: number;
}

const STORAGE_KEY = 'gaptykhong_user_location';

function readStoredLocation(): {
  coords: UserCoords | null;
  address: string | null;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { coords: null, address: null };
    const parsed = JSON.parse(raw) as Partial<StoredLocation>;
    if (
      typeof parsed.lat === 'number' &&
      typeof parsed.lng === 'number' &&
      !Number.isNaN(parsed.lat) &&
      !Number.isNaN(parsed.lng)
    ) {
      return {
        coords: { lat: parsed.lat, lng: parsed.lng },
        address: typeof parsed.address === 'string' ? parsed.address : null,
      };
    }
    return { coords: null, address: null };
  } catch {
    return { coords: null, address: null };
  }
}

function saveStoredLocation(coords: UserCoords, address?: string | null) {
  try {
    const payload: StoredLocation = {
      lat: coords.lat,
      lng: coords.lng,
      address: address ?? null,
      updatedAt: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function clearStoredLocation() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  suburb?: string;
  quarter?: string;
  neighbourhood?: string;
  village?: string;
  town?: string;
  city_district?: string;
  county?: string;
  city?: string;
  state?: string;
}

interface NominatimResponse {
  display_name?: string;
  address?: NominatimAddress;
}

function formatVietnameseAddress(data: NominatimResponse): string | null {
  const addr = data.address;
  if (addr) {
    const streetName = addr.road || addr.pedestrian || '';
    const streetPart = [addr.house_number, streetName]
      .filter(Boolean)
      .join(' ')
      .trim();
    const wardPart =
      addr.quarter || addr.suburb || addr.neighbourhood || addr.village || addr.town || '';
    const districtPart = addr.city_district || addr.county || '';
    const cityPart = addr.city || addr.state || '';

    const parts = [streetPart, wardPart, districtPart, cityPart].filter(
      (part, index, arr) => Boolean(part) && arr.indexOf(part) === index
    );

    if (parts.length > 0) {
      return parts.join(', ');
    }
  }

  if (data.display_name) {
    return data.display_name
      .split(',')
      .slice(0, 3)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
  }

  return null;
}

async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  // 1. Ưu tiên ArcGIS reverseGeocode (ổn định, không bị lỗi DNS Nominatim)
  try {
    const arcUrl = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&location=${encodeURIComponent(
      lng
    )},${encodeURIComponent(lat)}`;
    const arcRes = await fetch(arcUrl, {
      headers: { Accept: 'application/json' },
    });
    if (arcRes.ok) {
      const arcData = (await arcRes.json()) as {
        address?: {
          LongLabel?: string;
          ShortLabel?: string;
          Address?: string;
          Neighborhood?: string;
          District?: string;
          City?: string;
        };
      };
      const a = arcData.address;
      if (a) {
        const parts = [
          a.Address || a.ShortLabel,
          a.Neighborhood || a.District,
          a.City,
        ].filter((p, i, arr) => Boolean(p) && arr.indexOf(p) === i);
        if (parts.length > 0) return parts.join(', ');
        if (a.LongLabel) return a.LongLabel;
      }
    }
  } catch {
    // Fallback sang Nominatim bên dưới
  }

  // 2. Dự phòng Nominatim
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&accept-language=vi`;
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NominatimResponse;
    return formatVietnameseAddress(data);
  } catch {
    return null;
  }
}

/**
 * Manages the user's geolocation and reverse-geocoded address with localStorage
 * persistence so permitted coordinates are remembered across Home and Explore pages.
 */
export function useUserLocation() {
  const initial = readStoredLocation();
  const [coords, setCoordsState] = useState<UserCoords | null>(initial.coords);
  const [address, setAddress] = useState<string | null>(initial.address);
  const [locating, setLocating] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);
  const [locationMsg, setLocationMsg] = useState('');
  const lastAttemptedKeyRef = useRef<string | null>(null);

  const resolveAndSaveAddress = useCallback(async (target: UserCoords) => {
    const key = `${target.lat.toFixed(5)},${target.lng.toFixed(5)}`;
    lastAttemptedKeyRef.current = key;
    setResolvingAddress(true);
    const resolved = await reverseGeocode(target.lat, target.lng);
    setResolvingAddress(false);
    if (resolved) {
      setAddress(resolved);
      saveStoredLocation(target, resolved);
    }
  }, []);

  const setCoords = useCallback(
    (next: UserCoords | null) => {
      setCoordsState(next);
      if (next) {
        lastAttemptedKeyRef.current = null;
        setAddress(null);
        saveStoredLocation(next, null);
        void resolveAndSaveAddress(next);
      } else {
        lastAttemptedKeyRef.current = null;
        setAddress(null);
        clearStoredLocation();
      }
    },
    [resolveAndSaveAddress]
  );

  // If coords were loaded from localStorage without a cached address, resolve it once
  useEffect(() => {
    if (!coords || address || resolvingAddress) return;
    const key = `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`;
    if (lastAttemptedKeyRef.current === key) return;
    void resolveAndSaveAddress(coords);
  }, [coords, address, resolvingAddress, resolveAndSaveAddress]);

  const requestLocation = useCallback(
    (options?: {
      silent?: boolean;
      onSuccess?: (coords: UserCoords) => void;
    }) => {
      if (!options?.silent) {
        setLocationMsg('');
      }

      if (!('geolocation' in navigator)) {
        if (!options?.silent) {
          setLocationMsg('Trình duyệt không hỗ trợ định vị.');
        }
        return;
      }

      if (!options?.silent) {
        setLocating(true);
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const nextCoords: UserCoords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setCoords(nextCoords);
          setLocating(false);

          if (!options?.silent && pos.coords.accuracy > 1000) {
            setLocationMsg(
              `Định vị IP trên PC có sai số ~${(pos.coords.accuracy / 1000).toFixed(1)} km. Bạn có thể chuyển sang tab Bản đồ -> "Chọn trên bản đồ" để ghim đúng chỗ.`
            );
          }

          options?.onSuccess?.(nextCoords);
        },
        () => {
          setLocating(false);
          if (!options?.silent) {
            setLocationMsg(
              'Không thể lấy vị trí. Hãy cho phép quyền vị trí hoặc ghim trên Bản đồ.'
            );
          }
        },
        { enableHighAccuracy: false, maximumAge: 60000, timeout: 10000 }
      );
    },
    [setCoords]
  );

  // If permission was already granted previously, silently refresh coordinates on mount
  useEffect(() => {
    if (!('permissions' in navigator) || !navigator.permissions?.query) {
      return;
    }

    let active = true;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (active && status.state === 'granted') {
          requestLocation({ silent: true });
        }
      })
      .catch(() => {
        // Permissions API not supported for geolocation in some browsers
      });

    return () => {
      active = false;
    };
  }, [requestLocation]);

  const clearLocation = useCallback(() => {
    setLocationMsg('');
    setCoords(null);
  }, [setCoords]);

  return {
    coords,
    address,
    locating,
    resolvingAddress,
    locationMsg,
    setLocationMsg,
    setCoords,
    requestLocation,
    clearLocation,
  };
}
