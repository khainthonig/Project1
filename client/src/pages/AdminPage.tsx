import { type ChangeEvent, type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  adminApi,
  placesApi,
  reviewsApi,
  uploadApi,
} from '../services/api';
import {
  type Category,
  CATEGORY_LABELS,
  HANOI_WARDS,
  type Place,
  type Role,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { LocationPickerMap } from '../components/LocationPickerMap';

type AdminTab = 'places' | 'reviews' | 'users';
type ImageGroup = 'space' | 'menu';
type PendingImageItem = { id: string; file: File; previewUrl: string };
type DragImageState = {
  group: ImageGroup;
  kind: 'pending' | 'saved';
  idOrUrl: string;
};

export function AdminPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTab>('places');

  // State cho tab Địa điểm
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<Category>('CAFE');
  const [district, setDistrict] = useState(HANOI_WARDS[0]);
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [priceMin, setPriceMin] = useState('35000');
  const [priceMax, setPriceMax] = useState('80000');
  const [openTime, setOpenTime] = useState('07:30');
  const [closeTime, setCloseTime] = useState('22:30');
  const [urlInputs, setUrlInputs] = useState<Record<ImageGroup, string>>({
    space: '',
    menu: '',
  });
  const [savedUrls, setSavedUrls] = useState<Record<ImageGroup, string[]>>({
    space: [],
    menu: [],
  });
  const [removingImageUrl, setRemovingImageUrl] = useState<string | null>(null);
  const [pendingFiles, setPendingFiles] = useState<
    Record<ImageGroup, PendingImageItem[]>
  >({
    space: [],
    menu: [],
  });
  const [dragState, setDragState] = useState<DragImageState | null>(null);
  const [dragOverGroup, setDragOverGroup] = useState<ImageGroup | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [coordInput, setCoordInput] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [rawCaption, setRawCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // State tìm kiếm cho tab Bài viết & Tài khoản
  const [reviewSearch, setReviewSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  const { data: placesData } = useQuery({
    queryKey: ['places', 'admin'],
    queryFn: () => placesApi.list({ limit: 50, sort: 'newest' }),
    enabled: isAdmin && activeTab === 'places',
  });

  const { data: reviewsData, isLoading: loadingReviews } = useQuery({
    queryKey: ['admin', 'reviews', reviewSearch],
    queryFn: () => adminApi.getReviews(reviewSearch),
    enabled: isAdmin && activeTab === 'reviews',
  });

  const { data: usersData, isLoading: loadingUsers } = useQuery({
    queryKey: ['admin', 'users', userSearch],
    queryFn: () => adminApi.getUsers(userSearch),
    enabled: isAdmin && activeTab === 'users',
  });

  const resetPlaceForm = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setCategory('CAFE');
    setDistrict(HANOI_WARDS[0]);
    setAddress('');
    setDescription('');
    setPriceMin('35000');
    setPriceMax('80000');
    setOpenTime('07:30');
    setCloseTime('22:30');
    setSavedUrls({ space: [], menu: [] });
    setUrlInputs({ space: '', menu: '' });
    setPendingFiles((prev) => {
      prev.space.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      prev.menu.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return { space: [], menu: [] };
    });
    setSourceUrl('');
    setLatitude('');
    setLongitude('');
    setCoordInput('');
    setRawCaption('');
  };

  const createPlace = useMutation({
    mutationFn: placesApi.create,
    onSuccess: () => {
      resetPlaceForm();
      setStatusMsg('Đã thêm địa điểm mới thành công!');
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
    onError: (err: Error) => {
      setStatusMsg(`Lỗi: ${err.message}`);
    },
  });

  const updatePlace = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      placesApi.update(id, payload),
    onSuccess: () => {
      resetPlaceForm();
      setStatusMsg('Đã cập nhật địa điểm thành công!');
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
    onError: (err: Error) => {
      setStatusMsg(`Lỗi cập nhật: ${err.message}`);
    },
  });

  const handleStartEdit = (place: Place) => {
    setEditingId(place.id);
    setName(place.name);
    setSlug(place.slug);
    setCategory(place.category);
    setDistrict(place.district);
    setAddress(place.address);
    setDescription(place.description);
    setPriceMin(place.priceMin != null ? String(place.priceMin) : '');
    setPriceMax(place.priceMax != null ? String(place.priceMax) : '');
    setOpenTime(place.openTime || '07:30');
    setCloseTime(place.closeTime || '22:30');
    setSavedUrls({
      space: place.images || [],
      menu: place.menuImages || [],
    });
    setUrlInputs({ space: '', menu: '' });
    setPendingFiles((prev) => {
      prev.space.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      prev.menu.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      return { space: [], menu: [] };
    });
    setSourceUrl(place.sourceUrl || '');
    setLatitude(place.latitude != null ? String(place.latitude) : '');
    setLongitude(place.longitude != null ? String(place.longitude) : '');
    setStatusMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deletePlace = useMutation({
    mutationFn: placesApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
  });

  const deleteReview = useMutation({
    mutationFn: reviewsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
  });

  const updateUserRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      adminApi.updateUserRole(id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  const deleteUser = useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });

  const parseCaption = useMutation({
    mutationFn: adminApi.parseCaption,
    onSuccess: (res) => {
      const p = res.parsed;
      setName(p.name);
      setSlug(p.slug);
      setCategory(p.category);
      setDistrict(p.district);
      setAddress(p.address);
      setPriceMin(String(p.priceMin));
      setPriceMax(String(p.priceMax));
      setOpenTime(p.openTime);
      setCloseTime(p.closeTime);
      setDescription(p.description);
      if (p.sourceUrl) setSourceUrl(p.sourceUrl);
      setStatusMsg(
        res.engine === 'gemini'
          ? 'Đã dùng Gemini AI bóc tách và điền sẵn thông tin!'
          : 'Đã tự động bóc tách thông tin từ caption!'
      );
    },
    onError: (err: Error) => {
      setStatusMsg(`Lỗi phân tích caption: ${err.message}`);
    },
  });

  const addFilesToPending = (
    group: ImageGroup,
    files: File[],
    sourceLabel = 'chọn'
  ) => {
    if (files.length === 0) return;

    const nextItems: PendingImageItem[] = files.map((file, idx) => {
      const ext = file.type.split('/')[1] || 'png';
      const normalizedFile = file.name
        ? file
        : new File([file], `pasted-image-${Date.now()}-${idx}.${ext}`, {
            type: file.type || 'image/png',
          });
      return {
        id: `${normalizedFile.name}-${normalizedFile.size}-${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 7)}`,
        file: normalizedFile,
        previewUrl: URL.createObjectURL(normalizedFile),
      };
    });

    setPendingFiles((prev) => ({
      ...prev,
      [group]: [...prev[group], ...nextItems],
    }));
    const groupLabel = group === 'space' ? 'Ảnh không gian' : 'Ảnh menu';
    setStatusMsg(
      `Đã ${sourceLabel} ${files.length} ảnh vào mục ${groupLabel} (sẽ tải lên Cloudinary khi bạn nhấn lưu).`
    );
  };

  const handleFileChange = (
    group: ImageGroup,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    addFilesToPending(group, files, 'chọn');
    e.target.value = '';
  };

  const handlePasteImages = (
    group: ImageGroup,
    e: React.ClipboardEvent<HTMLElement>
  ) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = items
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);

    if (imageFiles.length > 0) {
      e.preventDefault();
      addFilesToPending(group, imageFiles, 'dán (Ctrl+V)');
    }
  };

  const handleRemovePendingFile = (group: ImageGroup, id: string) => {
    setPendingFiles((prev) => {
      const target = prev[group].find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return {
        ...prev,
        [group]: prev[group].filter((item) => item.id !== id),
      };
    });
  };

  const handleAddImageUrl = (group: ImageGroup) => {
    const trimmed = urlInputs[group].trim();
    if (!trimmed) return;
    setSavedUrls((prev) => {
      if (prev[group].includes(trimmed)) return prev;
      return { ...prev, [group]: [...prev[group], trimmed] };
    });
    setUrlInputs((prev) => ({ ...prev, [group]: '' }));
  };

  const handleRemoveImageUrl = async (
    group: ImageGroup,
    urlToRemove: string
  ) => {
    setRemovingImageUrl(urlToRemove);
    setStatusMsg('');
    try {
      if (urlToRemove.includes('res.cloudinary.com')) {
        await uploadApi.deleteImage(urlToRemove);
      }
      const nextGroupUrls = savedUrls[group].filter(
        (item) => item !== urlToRemove
      );
      setSavedUrls((prev) => ({
        ...prev,
        [group]: nextGroupUrls,
      }));

      if (editingId) {
        await placesApi.update(
          editingId,
          group === 'space'
            ? { images: nextGroupUrls }
            : { menuImages: nextGroupUrls }
        );
        queryClient.invalidateQueries({ queryKey: ['places'] });
      }
      setStatusMsg('Đã xóa ảnh khỏi danh sách và Cloudinary.');
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Không thể xóa ảnh trên Cloudinary.'
      );
    } finally {
      setRemovingImageUrl(null);
    }
  };

  const moveImageBetweenGroups = (
    fromGroup: ImageGroup,
    toGroup: ImageGroup,
    kind: 'pending' | 'saved',
    idOrUrl: string
  ) => {
    if (fromGroup === toGroup) return;

    if (kind === 'pending') {
      setPendingFiles((prev) => {
        const target = prev[fromGroup].find((item) => item.id === idOrUrl);
        if (!target) return prev;
        return {
          ...prev,
          [fromGroup]: prev[fromGroup].filter((item) => item.id !== idOrUrl),
          [toGroup]: [...prev[toGroup], target],
        };
      });
    } else {
      setSavedUrls((prev) => {
        if (!prev[fromGroup].includes(idOrUrl)) return prev;
        const nextTo = prev[toGroup].includes(idOrUrl)
          ? prev[toGroup]
          : [...prev[toGroup], idOrUrl];
        return {
          ...prev,
          [fromGroup]: prev[fromGroup].filter((u) => u !== idOrUrl),
          [toGroup]: nextTo,
        };
      });
    }

    const toLabel = toGroup === 'space' ? 'Ảnh không gian' : 'Ảnh menu';
    setStatusMsg(`Đã chuyển ảnh sang mục ${toLabel}.`);
  };

  const handleApplyCoordOrMapLink = async () => {
    const text = coordInput.trim();
    if (!text) return;

    // 1. Dạng link Google Maps đầy đủ hoặc cặp tọa độ
    const googleAtMatch = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const google3d4dMatch = text.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    const pairMatch = text.match(/(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)/);

    const match = google3d4dMatch || googleAtMatch || pairMatch;
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        setLatitude(lat.toFixed(6));
        setLongitude(lng.toFixed(6));
        setCoordInput('');
        setStatusMsg(`Đã ghim đúng tọa độ (${lat.toFixed(5)}, ${lng.toFixed(5)})!`);
        return;
      }
    }

    // 2. Link rút gọn Google Maps (VD: https://maps.app.goo.gl/...)
    if (/^https?:\/\//i.test(text)) {
      setGeocoding(true);
      setStatusMsg('');
      try {
        const res = await adminApi.resolveMapLink(text);
        setLatitude(res.latitude.toFixed(6));
        setLongitude(res.longitude.toFixed(6));
        setCoordInput('');
        setStatusMsg(
          `Đã giải nén link Google Maps và ghim tọa độ (${res.latitude}, ${res.longitude})!`
        );
      } catch (err) {
        setStatusMsg(
          err instanceof Error
            ? err.message
            : 'Không đọc được tọa độ từ link Google Maps này.'
        );
      } finally {
        setGeocoding(false);
      }
      return;
    }

    setStatusMsg(
      'Không đọc được tọa độ. Hãy dán cặp số (VD: 21.0235, 105.8271) hoặc link Google Maps.'
    );
  };

  const handleGeocodeAddress = async () => {
    const rawAddr = (address || name).trim();
    if (!rawAddr) {
      setStatusMsg('Vui lòng nhập địa chỉ hoặc tên quán trước khi tìm tọa độ.');
      return;
    }

    setGeocoding(true);
    setStatusMsg('');

    const hanoiBox = 'viewbox=105.28,21.39,106.03,20.56&bounded=1';
    const normalizedAddr = rawAddr
      .replace(/\bP\.\s*/gi, 'Phố ')
      .replace(/,\s*(Việt Nam|Vietnam)\s*$/i, '')
      .replace(/,\s*Hà Nội\s*$/i, '')
      .trim();

    const simplifiedStreet = normalizedAddr
      .replace(/^(số\s*)?\d+[a-z0-9/-]*\s+/i, '')
      .replace(/ngách\s*\d+[a-z0-9/-]*,?\s*/gi, '')
      .replace(/ngõ\s*\d+[a-z0-9/-]*,?\s*/gi, '')
      .trim();

    const nominatimQueries = [
      `${normalizedAddr}, Hà Nội`,
      simplifiedStreet && simplifiedStreet !== normalizedAddr
        ? `${simplifiedStreet}, Hà Nội`
        : '',
    ].filter(Boolean);

    const districtShort = district.replace(/^(Phường|Xã)\s+/i, '').trim();
    const arcgisQueries = [
      `${normalizedAddr}, ${districtShort}, Hà Nội`,
      simplifiedStreet && simplifiedStreet !== normalizedAddr
        ? `${simplifiedStreet}, ${districtShort}, Hà Nội`
        : '',
      `${normalizedAddr}, Hà Nội`,
      simplifiedStreet && simplifiedStreet !== normalizedAddr
        ? `${simplifiedStreet}, Hà Nội`
        : '',
    ].filter(Boolean);

    try {
      // 1. Ưu tiên ArcGIS World Geocoder (nhận diện tốt số nhà, ngõ tiếng Việt)
      for (const q of arcgisQueries) {
        try {
          const arcRes = await fetch(
            `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&maxLocations=1&countryCode=VNM&outFields=Addr_type&location=105.8542,21.0285&SingleLine=${encodeURIComponent(
              q
            )}`
          );
          if (arcRes.ok) {
            const arcData = (await arcRes.json()) as {
              candidates?: Array<{
                address?: string;
                location?: { x: number; y: number };
                score?: number;
                attributes?: { Addr_type?: string };
              }>;
            };
            const best = arcData.candidates?.[0];
            const addrType = best?.attributes?.Addr_type || '';
            const isGenericCity =
              addrType === 'Locality' ||
              (best?.location &&
                Math.abs(best.location.y - 21.03333) < 0.0005 &&
                Math.abs(best.location.x - 105.83333) < 0.0005);

            if (best?.location && (best.score ?? 0) >= 75 && !isGenericCity) {
              setLatitude(Number(best.location.y).toFixed(6));
              setLongitude(Number(best.location.x).toFixed(6));
              setStatusMsg(
                `Đã nhảy tới: ${best.address || q} (bạn có thể click lại lên bản đồ hoặc dán link Google Maps để chỉnh chính xác từng mét).`
              );
              return;
            }
          }
        } catch {
          // Bỏ qua nếu ArcGIS lỗi mạng, chuyển sang dịch vụ dự phòng
        }
      }

      // 2. Dự phòng qua Photon (tìm mờ tên đường tiếng Việt)
      try {
        const photonRes = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(
            `${normalizedAddr}, Hà Nội`
          )}&lat=21.0285&lon=105.8542&limit=1`
        );
        if (photonRes.ok) {
          const photonData = (await photonRes.json()) as {
            features?: Array<{
              geometry?: { coordinates?: [number, number] };
              properties?: { name?: string; street?: string };
            }>;
          };
          const feat = photonData.features?.[0];
          const coords = feat?.geometry?.coordinates;
          if (coords) {
            setLatitude(Number(coords[1]).toFixed(6));
            setLongitude(Number(coords[0]).toFixed(6));
            setStatusMsg(
              `Đã nhảy tới vị trí gần đúng (${feat?.properties?.street || feat?.properties?.name || normalizedAddr}).`
            );
            return;
          }
        }
      } catch {
        // Chuyển tiếp sang Nominatim
      }

      // 3. Dự phòng qua Nominatim
      for (const q of [...nominatimQueries, `${district}, Hà Nội`]) {
        try {
          const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=json&limit=1&${hanoiBox}&q=${encodeURIComponent(
              q
            )}`
          );
          if (!nomRes.ok) continue;
          const nomList = (await nomRes.json()) as Array<{
            lat: string;
            lon: string;
            display_name?: string;
          }>;
          if (nomList && nomList.length > 0) {
            setLatitude(Number(nomList[0].lat).toFixed(6));
            setLongitude(Number(nomList[0].lon).toFixed(6));
            setStatusMsg(
              `Đã nhảy tới: ${nomList[0].display_name || q} (bạn có thể click lại lên bản đồ để chỉnh chính xác từng mét).`
            );
            return;
          }
        } catch {
          // Tiếp tục thử query/dịch vụ tiếp theo
        }
      }

      setStatusMsg(
        'Không tìm thấy tọa độ tự động. Bạn có thể kéo bản đồ và click trực tiếp để ghim.'
      );
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const latNum = latitude.trim() ? Number(latitude) : undefined;
    const lngNum = longitude.trim() ? Number(longitude) : undefined;

    const finalSpaceImages = [...savedUrls.space];
    const spaceInputTrimmed = urlInputs.space.trim();
    if (spaceInputTrimmed && !finalSpaceImages.includes(spaceInputTrimmed)) {
      finalSpaceImages.push(spaceInputTrimmed);
    }

    const finalMenuImages = [...savedUrls.menu];
    const menuInputTrimmed = urlInputs.menu.trim();
    if (menuInputTrimmed && !finalMenuImages.includes(menuInputTrimmed)) {
      finalMenuImages.push(menuInputTrimmed);
    }

    const totalPending = pendingFiles.space.length + pendingFiles.menu.length;
    if (totalPending > 0) {
      setUploading(true);
      setStatusMsg(`Đang tải ${totalPending} ảnh lên Cloudinary...`);
      try {
        const [uploadedSpace, uploadedMenu] = await Promise.all([
          Promise.all(
            pendingFiles.space.map((item) => uploadApi.uploadImage(item.file))
          ),
          Promise.all(
            pendingFiles.menu.map((item) => uploadApi.uploadImage(item.file))
          ),
        ]);
        uploadedSpace.forEach((res) => {
          if (res.url) finalSpaceImages.push(res.url);
        });
        uploadedMenu.forEach((res) => {
          if (res.url) finalMenuImages.push(res.url);
        });
      } catch (err) {
        setUploading(false);
        setStatusMsg(
          err instanceof Error
            ? `Lỗi tải ảnh lên Cloudinary: ${err.message}`
            : 'Lỗi tải ảnh lên Cloudinary.'
        );
        return;
      }
      setUploading(false);
    }

    const payload = {
      name,
      slug,
      category,
      district,
      address,
      latitude:
        latNum !== undefined && !Number.isNaN(latNum) ? latNum : undefined,
      longitude:
        lngNum !== undefined && !Number.isNaN(lngNum) ? lngNum : undefined,
      description,
      priceMin: Number(priceMin) || 0,
      priceMax: Number(priceMax) || 0,
      openTime,
      closeTime,
      images: finalSpaceImages,
      menuImages: finalMenuImages,
      sourceUrl: sourceUrl.trim() || undefined,
    };

    if (editingId) {
      updatePlace.mutate({ id: editingId, payload });
    } else {
      createPlace.mutate(payload);
    }
  };

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold">
          Bạn cần tài khoản Quản trị viên (ADMIN) để truy cập trang này.
        </h1>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            Bảng điều khiển Quản trị
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Quản lý địa điểm, bài viết đánh giá và tài khoản người dùng
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="inline-flex self-start rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
          <button
            type="button"
            onClick={() => setActiveTab('places')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeTab === 'places'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            <MapPin className="h-4 w-4" />
            Địa điểm
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reviews')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeTab === 'reviews'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            Bài viết
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeTab === 'users'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            <Users className="h-4 w-4" />
            Tài khoản
          </button>
        </div>
      </div>

      {/* TAB 1: QUẢN LÝ ĐỊA ĐIỂM */}
      {activeTab === 'places' && (
        <div className="space-y-8">
          {/* AI Quick Parse Caption */}
          <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 dark:border-amber-900/50 dark:bg-amber-950/20">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
                <Sparkles className="h-4 w-4 text-amber-600" />
                Nhập nhanh từ Facebook / TikTok / Threads (Gemini AI)
              </h2>
            </div>
            <textarea
              rows={3}
              value={rawCaption}
              onChange={(e) => setRawCaption(e.target.value)}
              placeholder="Dán đoạn caption hoặc bài review bạn copy từ Facebook, TikTok, Threads vào đây..."
              className="w-full rounded-xl border border-amber-200 bg-white p-3 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={parseCaption.isPending || rawCaption.trim().length < 5}
                onClick={() => parseCaption.mutate(rawCaption)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50 dark:bg-amber-500 dark:text-stone-950"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {parseCaption.isPending
                  ? 'Đang phân tích bằng AI...'
                  : 'Tự điền form bằng AI'}
              </button>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                {editingId ? (
                  <Pencil className="h-5 w-5 text-amber-600" />
                ) : (
                  <Plus className="h-5 w-5 text-amber-600" />
                )}
                {editingId ? 'Chỉnh sửa địa điểm' : 'Thêm địa điểm mới'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    resetPlaceForm();
                    setStatusMsg('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <X className="h-3.5 w-3.5" />
                  Hủy sửa
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Tên địa điểm <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="VD: Cà Phê Đinh"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Slug URL <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="VD: ca-phe-dinh-hoan-kiem"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Loại hình
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                >
                  {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Phường / Xã <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  list="hanoi-areas"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  placeholder="VD: Phường Hoàn Kiếm..."
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
                <datalist id="hanoi-areas">
                  {HANOI_WARDS.map((w) => (
                    <option key={w} value={w} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Địa chỉ chi tiết <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="VD: 15 Hàng Tre, Phường Hoàn Kiếm, Hà Nội"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Giá thấp nhất (VND)
                </label>
                <input
                  type="number"
                  value={priceMin}
                  onChange={(e) => setPriceMin(e.target.value)}
                  placeholder="35000"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Giá cao nhất (VND)
                </label>
                <input
                  type="number"
                  value={priceMax}
                  onChange={(e) => setPriceMax(e.target.value)}
                  placeholder="80000"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Giờ mở cửa
                </label>
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Giờ đóng cửa
                </label>
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                    Đánh dấu vị trí quán trên bản đồ{' '}
                    {latitude && longitude && (
                      <span className="ml-1 font-normal text-amber-600 dark:text-amber-400">
                        ({latitude}, {longitude})
                      </span>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={handleGeocodeAddress}
                    disabled={geocoding}
                    className="text-xs font-semibold text-amber-600 hover:underline disabled:opacity-50 dark:text-amber-400"
                  >
                    {geocoding
                      ? 'Đang tìm...'
                      : 'Tự nhảy tới địa chỉ đang nhập'}
                  </button>
                </div>
                <LocationPickerMap
                  latitude={latitude ? Number(latitude) : undefined}
                  longitude={longitude ? Number(longitude) : undefined}
                  onChange={(lat, lng) => {
                    setLatitude(String(lat));
                    setLongitude(String(lng));
                  }}
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={coordInput}
                    onChange={(e) => setCoordInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCoordOrMapLink();
                      }
                    }}
                    placeholder="Hoặc dán tọa độ (21.0235, 105.8271) / link Google Maps để ghim chuẩn từng mét..."
                    className="min-w-[220px] flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs outline-none dark:border-stone-700 dark:bg-stone-950"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoordOrMapLink}
                    className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                  >
                    Áp dụng tọa độ
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-stone-500">
                  Click thẳng lên bản đồ hoặc dán tọa độ từ Google Maps để ghim
                  chính xác vị trí quán.
                </p>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Mô tả địa điểm <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả ngắn gọn về không gian, đồ uống/món ăn..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            {(['space', 'menu'] as const).map((group) => {
              const isSpace = group === 'space';
              const targetGroup: ImageGroup = isSpace ? 'menu' : 'space';
              const title = isSpace
                ? 'Ảnh không gian (hiển thị chính)'
                : 'Ảnh menu (hiển thị phía dưới)';
              const moveLabel = isSpace ? '→ Menu' : '← Không gian';
              const groupUrls = savedUrls[group];
              const groupPending = pendingFiles[group];
              const isDropTarget =
                dragOverGroup === group &&
                dragState !== null &&
                dragState.group !== group;

              return (
                <div
                  key={group}
                  onPaste={(e) => handlePasteImages(group, e)}
                  onDragOver={(e) => {
                    if (dragState && dragState.group !== group) {
                      e.preventDefault();
                      setDragOverGroup(group);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setDragOverGroup((prev) => (prev === group ? null : prev));
                    }
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragState && dragState.group !== group) {
                      moveImageBetweenGroups(
                        dragState.group,
                        group,
                        dragState.kind,
                        dragState.idOrUrl
                      );
                    }
                    setDragState(null);
                    setDragOverGroup(null);
                  }}
                  className={`rounded-2xl border border-dashed p-3.5 transition focus-within:border-amber-500 ${
                    isDropTarget
                      ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-400/40 dark:border-amber-500 dark:bg-amber-950/30'
                      : 'border-stone-300 bg-stone-50/60 dark:border-stone-700 dark:bg-stone-950/40'
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      {title} ({groupUrls.length + groupPending.length} ảnh — chọn nhiều ảnh, dán URL hoặc bấm Ctrl+V)
                    </label>
                    <span className="text-[11px] text-stone-400">
                      Kéo thả ảnh giữa 2 khung để chuyển nhóm
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="url"
                      value={urlInputs[group]}
                      onChange={(e) =>
                        setUrlInputs((prev) => ({
                          ...prev,
                          [group]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddImageUrl(group);
                        }
                      }}
                      placeholder="Dán URL ảnh hoặc nhấn Ctrl+V để dán ảnh trực tiếp từ clipboard..."
                      className="flex-1 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                    />
                    {urlInputs[group].trim() && (
                      <button
                        type="button"
                        onClick={() => handleAddImageUrl(group)}
                        className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                      >
                        Thêm URL
                      </button>
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-100 px-4 py-2.5 text-sm font-medium hover:bg-stone-200 dark:border-stone-700 dark:bg-stone-800">
                      <Upload className="h-4 w-4" />
                      Chọn nhiều ảnh
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => handleFileChange(group, e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {(groupPending.length > 0 || groupUrls.length > 0) && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                      {groupPending.map((item) => (
                        <div
                          key={item.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', item.id);
                            setDragState({
                              group,
                              kind: 'pending',
                              idOrUrl: item.id,
                            });
                          }}
                          onDragEnd={() => {
                            setDragState(null);
                            setDragOverGroup(null);
                          }}
                          className="group relative aspect-[4/3] cursor-grab overflow-hidden rounded-xl border border-amber-300 bg-stone-100 active:cursor-grabbing dark:border-amber-700 dark:bg-stone-800"
                        >
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="pointer-events-none h-full w-full object-cover"
                          />
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-600/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Chờ tải lên
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              moveImageBetweenGroups(
                                group,
                                targetGroup,
                                'pending',
                                item.id
                              )
                            }
                            title={`Chuyển sang ${isSpace ? 'Ảnh menu' : 'Ảnh không gian'}`}
                            className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-90 transition hover:bg-amber-600"
                          >
                            {moveLabel}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePendingFile(group, item.id)}
                            title="Xóa ảnh này"
                            className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white transition hover:bg-rose-600"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                      {groupUrls.map((url) => (
                        <div
                          key={url}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', url);
                            setDragState({
                              group,
                              kind: 'saved',
                              idOrUrl: url,
                            });
                          }}
                          onDragEnd={() => {
                            setDragState(null);
                            setDragOverGroup(null);
                          }}
                          className="group relative aspect-[4/3] cursor-grab overflow-hidden rounded-xl border border-stone-200 bg-stone-100 active:cursor-grabbing dark:border-stone-700 dark:bg-stone-800"
                        >
                          <img
                            src={url}
                            alt="URL preview"
                            className="pointer-events-none h-full w-full object-cover"
                          />
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-stone-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            URL
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              moveImageBetweenGroups(
                                group,
                                targetGroup,
                                'saved',
                                url
                              )
                            }
                            title={`Chuyển sang ${isSpace ? 'Ảnh menu' : 'Ảnh không gian'}`}
                            className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-90 transition hover:bg-amber-600"
                          >
                            {moveLabel}
                          </button>
                          <button
                            type="button"
                            disabled={removingImageUrl === url}
                            onClick={() => handleRemoveImageUrl(group, url)}
                            title="Xóa ảnh này (xóa cả trên Cloudinary)"
                            className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white transition hover:bg-rose-600 disabled:opacity-50"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Link nguồn tham khảo (không bắt buộc)
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://www.tiktok.com/... hoặc link Facebook / Threads"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            {statusMsg && (
              <p className="text-sm font-medium text-amber-600 dark:text-amber-400">
                {statusMsg}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={uploading || createPlace.isPending || updatePlace.isPending}
                className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
              >
                {uploading
                  ? 'Đang tải ảnh...'
                  : editingId
                    ? updatePlace.isPending
                      ? 'Đang cập nhật...'
                      : 'Lưu thay đổi'
                    : createPlace.isPending
                      ? 'Đang lưu...'
                      : 'Tạo địa điểm'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    resetPlaceForm();
                    setStatusMsg('');
                  }}
                  className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
              <h2 className="font-bold">
                Danh sách địa điểm ({placesData?.pagination.total ?? 0})
              </h2>
            </div>
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {placesData?.items.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-stone-500">
                  Chưa có địa điểm nào. Hãy thêm địa điểm đầu tiên ở form trên.
                </p>
              ) : (
                placesData?.items.map((place) => (
                  <div
                    key={place.id}
                    className="flex items-center justify-between gap-4 px-6 py-3.5"
                  >
                    <div>
                      <Link
                        to={`/places/${place.slug}`}
                        className="font-semibold hover:text-amber-600"
                      >
                        {place.name}
                      </Link>
                      <p className="text-xs text-stone-500">
                        {CATEGORY_LABELS[place.category]} · {place.district} ·{' '}
                        {place.address}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(place)}
                        className="rounded-lg p-2 text-stone-500 hover:bg-amber-50 hover:text-amber-600 dark:text-stone-400 dark:hover:bg-amber-950/40"
                        title="Chỉnh sửa địa điểm"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePlace.mutate(place.id)}
                        className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        title="Xóa địa điểm"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QUẢN LÝ BÀI VIẾT / ĐÁNH GIÁ */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 dark:border-stone-800 dark:bg-stone-900">
            <Search className="h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={reviewSearch}
              onChange={(e) => setReviewSearch(e.target.value)}
              placeholder="Tìm theo nội dung bài viết, tên người dùng hoặc tên địa điểm..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
              <h2 className="font-bold">
                Bài viết đánh giá ({reviewsData?.items.length ?? 0})
              </h2>
            </div>
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {loadingReviews ? (
                <p className="px-6 py-8 text-center text-sm text-stone-500">
                  Đang tải danh sách bài viết...
                </p>
              ) : reviewsData?.items.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-stone-500">
                  Chưa có bài viết đánh giá nào.
                </p>
              ) : (
                reviewsData?.items.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex items-start justify-between gap-4 px-6 py-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold">{rev.user.name}</span>
                        <span className="text-xs text-stone-400">
                          ({rev.user.email})
                        </span>
                        <span className="text-stone-400">·</span>
                        <Link
                          to={`/places/${rev.place.slug}`}
                          className="font-medium text-amber-600 hover:underline"
                        >
                          {rev.place.name}
                        </Link>
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-amber-500">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          {rev.rating}
                        </span>
                      </div>
                      <p className="text-sm text-stone-700 dark:text-stone-300">
                        {rev.comment}
                      </p>
                      <p className="text-xs text-stone-400">
                        {new Date(rev.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteReview.mutate(rev.id)}
                      className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Xóa bài viết"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: QUẢN LÝ TÀI KHOẢN */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 dark:border-stone-800 dark:bg-stone-900">
            <Search className="h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Tìm tài khoản theo tên hoặc email..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
              <h2 className="font-bold">
                Danh sách tài khoản ({usersData?.items.length ?? 0})
              </h2>
            </div>
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {loadingUsers ? (
                <p className="px-6 py-8 text-center text-sm text-stone-500">
                  Đang tải danh sách tài khoản...
                </p>
              ) : usersData?.items.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-stone-500">
                  Không tìm thấy tài khoản nào.
                </p>
              ) : (
                usersData?.items.map((acc) => {
                  const isSelf = acc.id === user.id;
                  return (
                    <div
                      key={acc.id}
                      className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{acc.name}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              acc.role === 'ADMIN'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                            }`}
                          >
                            {acc.role}
                          </span>
                          {isSelf && (
                            <span className="text-xs text-stone-400">
                              (Bạn)
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-500">
                          {acc.email} · {acc._count.reviews} bài viết ·{' '}
                          {acc._count.favorites} đã lưu
                        </p>
                      </div>

                      {!isSelf && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateUserRole.mutate({
                                id: acc.id,
                                role: acc.role === 'ADMIN' ? 'USER' : 'ADMIN',
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                          >
                            <Shield className="h-3.5 w-3.5 text-amber-600" />
                            {acc.role === 'ADMIN'
                              ? 'Hạ xuống USER'
                              : 'Nâng lên ADMIN'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteUser.mutate(acc.id)}
                            className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            title="Xóa tài khoản"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
