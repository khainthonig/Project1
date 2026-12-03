import { type ChangeEvent, type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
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
  type Role,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { LocationPickerMap } from '../components/LocationPickerMap';

type AdminTab = 'places' | 'reviews' | 'users';

export function AdminPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTab>('places');

  // State cho tab Địa điểm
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
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<
    Array<{ id: string; file: File; previewUrl: string }>
  >([]);
  const [sourceUrl, setSourceUrl] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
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

  const createPlace = useMutation({
    mutationFn: placesApi.create,
    onSuccess: () => {
      setStatusMsg('Đã thêm địa điểm mới thành công!');
      setName('');
      setSlug('');
      setAddress('');
      setDescription('');
      setImageUrlInput('');
      setImageUrls([]);
      setPendingFiles((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        return [];
      });
      setSourceUrl('');
      setLatitude('');
      setLongitude('');
      setRawCaption('');
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
    onError: (err: Error) => {
      setStatusMsg(`Lỗi: ${err.message}`);
    },
  });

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

  const addFilesToPending = (files: File[], sourceLabel = 'chọn') => {
    if (files.length === 0) return;

    const nextItems = files.map((file, idx) => {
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

    setPendingFiles((prev) => [...prev, ...nextItems]);
    setStatusMsg(
      `Đã ${sourceLabel} ${files.length} ảnh (sẽ tải lên Cloudinary khi bạn nhấn Tạo địa điểm).`
    );
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    addFilesToPending(files, 'chọn');
    e.target.value = '';
  };

  const handlePasteImages = (e: React.ClipboardEvent<HTMLElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageFiles = items
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);

    if (imageFiles.length > 0) {
      e.preventDefault();
      addFilesToPending(imageFiles, 'dán (Ctrl+V)');
    }
  };

  const handleRemovePendingFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!imageUrls.includes(trimmed)) {
      setImageUrls((prev) => [...prev, trimmed]);
    }
    setImageUrlInput('');
  };

  const handleRemoveImageUrl = (url: string) => {
    setImageUrls((prev) => prev.filter((item) => item !== url));
  };

  const handleGeocodeAddress = async () => {
    const rawAddress = address.trim();
    const rawName = name.trim();
    const rawDistrict = district.trim();

    if (!rawAddress && !rawName) {
      setStatusMsg('Vui lòng nhập địa chỉ hoặc tên quán trước khi tìm tọa độ.');
      return;
    }

    setGeocoding(true);
    setStatusMsg('');

    const districtShort = rawDistrict.replace(/^(Phường|Xã)\s+/i, '').trim();
    const baseText = rawAddress || rawName;
    // Bỏ tiền tố "Số", số nhà đầu chuỗi (VD: "16 Đường Trung Hoà" -> "Đường Trung Hoà")
    const firstPart = baseText.split(',')[0].trim();
    const streetOnly = firstPart
      .replace(/^(số|so)\s+/i, '')
      .replace(/^\d+[a-zA-Z]?(?:\/\d+)*\s+/, '')
      .trim();
    const streetWithoutPrefix = streetOnly
      .replace(/^(đường|duong|phố|pho|ngõ|ngo|hẻm|hem)\s+/i, '')
      .trim();

    const candidateQueries = Array.from(
      new Set(
        [
          `${baseText}, Hà Nội, Việt Nam`,
          `${firstPart}, ${districtShort}, Hà Nội, Việt Nam`,
          streetOnly ? `${streetOnly}, ${districtShort}, Hà Nội, Việt Nam` : '',
          streetWithoutPrefix
            ? `${streetWithoutPrefix}, ${districtShort}, Hà Nội, Việt Nam`
            : '',
          streetOnly ? `${streetOnly}, Hà Nội, Việt Nam` : '',
          `${baseText}, ${rawDistrict}, Hà Nội, Việt Nam`,
        ]
          .map((q) => q.replace(/\s+,/g, ',').replace(/,\s*,+/g, ',').trim())
          .filter(Boolean)
      )
    );

    const broadTypes = new Set([
      'administrative',
      'city',
      'town',
      'village',
      'suburb',
      'quarter',
      'neighbourhood',
      'county',
      'state',
    ]);

    type NominatimItem = {
      lat: string;
      lon: string;
      display_name?: string;
      type?: string;
      addresstype?: string;
    };

    try {
      let bestMatch: NominatimItem | null = null;
      let fallbackMatch: NominatimItem | null = null;

      for (const query of candidateQueries) {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=vn&viewbox=105.28,21.39,106.02,20.56&bounded=1&accept-language=vi&q=${encodeURIComponent(
            query
          )}`
        );
        if (!res.ok) continue;

        const list = (await res.json()) as NominatimItem[];

        if (!list || list.length === 0) continue;

        if (!fallbackMatch) {
          fallbackMatch = list[0];
        }

        const specific = list.find((item) => {
          const t = (item.addresstype || item.type || '').toLowerCase();
          return !broadTypes.has(t);
        });

        if (specific) {
          bestMatch = specific;
          break;
        }
      }

      const chosen = bestMatch || fallbackMatch;
      if (chosen) {
        setLatitude(Number(chosen.lat).toFixed(6));
        setLongitude(Number(chosen.lon).toFixed(6));
        const shortLabel = chosen.display_name
          ? chosen.display_name.split(',').slice(0, 3).join(', ')
          : `${Number(chosen.lat).toFixed(5)}, ${Number(chosen.lon).toFixed(5)}`;
        setStatusMsg(
          bestMatch
            ? `Đã nhảy tới: ${shortLabel}`
            : `Chỉ tìm thấy khu vực gần đúng (${shortLabel}). Hãy click lên bản đồ để ghim chính xác số nhà.`
        );
      } else {
        setStatusMsg(
          'Không tìm thấy tọa độ tự động. Bạn có thể click thẳng lên bản đồ để ghim vị trí.'
        );
      }
    } catch {
      setStatusMsg('Lỗi kết nối dịch vụ tìm tọa độ.');
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    const latNum = latitude.trim() ? Number(latitude) : undefined;
    const lngNum = longitude.trim() ? Number(longitude) : undefined;

    const finalImages = [...imageUrls];
    if (imageUrlInput.trim() && !finalImages.includes(imageUrlInput.trim())) {
      finalImages.push(imageUrlInput.trim());
    }

    if (pendingFiles.length > 0) {
      setUploading(true);
      setStatusMsg(`Đang tải ${pendingFiles.length} ảnh lên Cloudinary...`);
      try {
        const uploaded = await Promise.all(
          pendingFiles.map((item) => uploadApi.uploadImage(item.file))
        );
        uploaded.forEach((res) => {
          if (res.url) finalImages.push(res.url);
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

    createPlace.mutate({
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
      images: finalImages,
      sourceUrl: sourceUrl.trim() || undefined,
    });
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
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Plus className="h-5 w-5 text-amber-600" />
              Thêm địa điểm mới
            </h2>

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
                <p className="mt-1 text-[11px] text-stone-500">
                  Click thẳng lên bản đồ để ghim chính xác vị trí quán (hệ thống
                  sẽ tự lưu Vĩ độ / Kinh độ vào Database).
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

            <div
              onPaste={handlePasteImages}
              className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 p-3.5 transition focus-within:border-amber-500 dark:border-stone-700 dark:bg-stone-950/40"
            >
              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Hình ảnh địa điểm (chọn nhiều ảnh, dán URL hoặc bấm Ctrl+V để dán ảnh trực tiếp — chỉ tải lên Cloudinary khi bấm Tạo địa điểm)
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddImageUrl();
                    }
                  }}
                  placeholder="Dán URL ảnh hoặc nhấn Ctrl+V để dán ảnh trực tiếp từ clipboard..."
                  className="flex-1 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                />
                {imageUrlInput.trim() && (
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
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
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {(pendingFiles.length > 0 || imageUrls.length > 0) && (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                  {pendingFiles.map((item) => (
                    <div
                      key={item.id}
                      className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-amber-300 bg-stone-100 dark:border-amber-700 dark:bg-stone-800"
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-amber-600/90 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        Chờ tải lên
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemovePendingFile(item.id)}
                        title="Xóa ảnh này"
                        className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white transition hover:bg-rose-600"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {imageUrls.map((url) => (
                    <div
                      key={url}
                      className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-stone-200 bg-stone-100 dark:border-stone-700 dark:bg-stone-800"
                    >
                      <img
                        src={url}
                        alt="URL preview"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-stone-900/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        URL
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveImageUrl(url)}
                        title="Xóa ảnh này"
                        className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white transition hover:bg-rose-600"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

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

            <button
              type="submit"
              disabled={uploading || createPlace.isPending}
              className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
            >
              {uploading
                ? 'Đang tải ảnh...'
                : createPlace.isPending
                  ? 'Đang lưu...'
                  : 'Tạo địa điểm'}
            </button>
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
                    <button
                      type="button"
                      onClick={() => deletePlace.mutate(place.id)}
                      className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Xóa địa điểm"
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
