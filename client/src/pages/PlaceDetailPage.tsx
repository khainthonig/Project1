import { type ChangeEvent, type ClipboardEvent, type FormEvent, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Banknote,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  Heart,
  LocateFixed,
  MapPin,
  Maximize2,
  Navigation,
  Pencil,
  Phone,
  Share2,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  favoritesApi,
  placesApi,
  reviewsApi,
  uploadApi,
} from '../services/api';
import { CATEGORY_LABELS } from '../types';
import { formatPriceRange, PlaceCard } from '../components/PlaceCard';
import { MapView } from '../components/MapView';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useUserLocation } from '../hooks/useUserLocation';
import { useToggleFavorite } from '../hooks/useToggleFavorite';
import {
  formatOpeningHoursDisplay,
  getPlaceOpenStatus,
} from '../utils/openHours';

export function PlaceDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { coords, address, locating, requestLocation } = useUserLocation();

  const branchParam = searchParams.get('branch') || '';
  const [selectedBranchId, setSelectedBranchId] = useState(branchParam);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewFiles, setReviewFiles] = useState<
    Array<{ id: string; file: File; previewUrl: string }>
  >([]);
  const [uploadingReviewImages, setUploadingReviewImages] = useState(false);
  const [reviewLightboxUrl, setReviewLightboxUrl] = useState<string | null>(
    null
  );
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [menuLightboxIndex, setMenuLightboxIndex] = useState<number | null>(
    null
  );

  useEffect(() => {
    setActiveImageIndex(0);
    setLightboxOpen(false);
    setMenuLightboxIndex(null);
  }, [slug]);

  const { data: place, isLoading, isError } = useQuery({
    queryKey: ['place', slug],
    queryFn: () => placesApi.getBySlug(slug!),
    enabled: Boolean(slug),
  });

  const { data: similarData } = useQuery({
    queryKey: ['place', slug, 'similar'],
    queryFn: () => placesApi.getSimilar(slug!),
    enabled: Boolean(slug),
  });

  useEffect(() => {
    const defaultTitle =
      'Gặp tý không — Khám phá ăn uống, cà phê & vui chơi Hà Nội';
    if (place?.name) {
      document.title = `${place.name} — Gặp tý không`;
    }
    return () => {
      document.title = defaultTitle;
    };
  }, [place?.name]);

  const { data: favData } = useQuery({
    queryKey: ['favorites'],
    queryFn: favoritesApi.list,
    enabled: Boolean(user),
  });

  const isFavorited = Boolean(
    place && favData?.items.some((item) => item.id === place.id)
  );

  const toggleFav = useToggleFavorite();

  const createReview = useMutation({
    mutationFn: (uploadedImages: string[]) =>
      reviewsApi.create(place!.id, {
        rating,
        comment,
        images: uploadedImages,
      }),
    onSuccess: () => {
      setComment('');
      setRating(5);
      setReviewError('');
      setReviewFiles((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        return [];
      });
      queryClient.invalidateQueries({ queryKey: ['place', slug] });
      toast.success('Đã đăng đánh giá của bạn!');
    },
    onError: (err: Error) => {
      setReviewError(err.message);
      toast.error(err.message);
    },
  });

  const deleteReview = useMutation({
    mutationFn: reviewsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['place', slug] });
      toast.info('Đã xóa đánh giá.');
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const addReviewImages = (files: File[]) => {
    if (files.length === 0) return;
    const remainingSlots = 5 - reviewFiles.length;
    if (remainingSlots <= 0) {
      toast.info('Tối đa 5 ảnh cho mỗi đánh giá.');
      return;
    }
    const accepted = files.slice(0, remainingSlots).map((file, idx) => {
      const ext = file.type.split('/')[1] || 'png';
      const normalized = file.name
        ? file
        : new File([file], `review-${Date.now()}-${idx}.${ext}`, {
            type: file.type || 'image/png',
          });
      return {
        id: `${normalized.name}-${Date.now()}-${idx}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        file: normalized,
        previewUrl: URL.createObjectURL(normalized),
      };
    });
    setReviewFiles((prev) => [...prev, ...accepted]);
  };

  const handleReviewFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    addReviewImages(files);
    e.target.value = '';
  };

  const handleReviewPaste = (e: ClipboardEvent<HTMLFormElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgs = items
      .filter((i) => i.type.startsWith('image/'))
      .map((i) => i.getAsFile())
      .filter((f): f is File => f !== null);
    if (imgs.length > 0) {
      e.preventDefault();
      addReviewImages(imgs);
    }
  };

  const handleRemoveReviewFile = (id: string) => {
    setReviewFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) {
      setReviewError('Vui lòng nhập nhận xét.');
      return;
    }

    let uploadedUrls: string[] = [];
    if (reviewFiles.length > 0) {
      setUploadingReviewImages(true);
      try {
        const res = await Promise.all(
          reviewFiles.map((item) => uploadApi.uploadImage(item.file))
        );
        uploadedUrls = res.map((r) => r.url).filter(Boolean);
      } catch (err) {
        setUploadingReviewImages(false);
        toast.error(
          err instanceof Error
            ? `Lỗi tải ảnh đánh giá: ${err.message}`
            : 'Không thể tải ảnh đánh giá.'
        );
        return;
      }
      setUploadingReviewImages(false);
    }

    createReview.mutate(uploadedUrls);
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-5 h-5 w-36 animate-pulse rounded-md bg-stone-200 dark:bg-stone-800" />
        <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <div className="h-[300px] animate-pulse bg-stone-200 sm:h-[440px] dark:bg-stone-800" />
          <div className="space-y-4 p-6 sm:p-8">
            <div className="h-5 w-32 animate-pulse rounded-full bg-stone-200 dark:bg-stone-800" />
            <div className="h-9 w-2/3 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
            <div className="space-y-2 pt-2">
              <div className="h-4 w-full animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-4 w-5/6 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            </div>
            <div className="grid gap-3 pt-4 sm:grid-cols-3">
              <div className="h-5 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-5 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
              <div className="h-5 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (isError || !place) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-center sm:px-6">
        <p className="text-lg font-semibold">Không tìm thấy địa điểm này.</p>
        <Link
          to="/explore"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Quay lại danh sách
        </Link>
      </div>
    );
  }

  const images =
    place.images && place.images.length > 0
      ? place.images
      : [
          'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1000&q=80',
        ];
  const safeIndex = activeImageIndex < images.length ? activeImageIndex : 0;
  const mainImage = images[safeIndex];

  const handlePrevImage = () => {
    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextImage = () => {
    setActiveImageIndex((prev) => (prev + 1) % images.length);
  };

  const branches = place.branches || [];
  const activeBranch =
    branches.find((b) => b.id === (selectedBranchId || branchParam)) ||
    branches[0] ||
    null;

  const activeDistrict = activeBranch?.district ?? place.district;
  const activeAddress = activeBranch?.address ?? place.address;
  const activeLat = activeBranch?.latitude ?? place.latitude;
  const activeLng = activeBranch?.longitude ?? place.longitude;
  const activePhone = activeBranch?.phone ?? place.phone;
  const activeOpenTime = activeBranch?.openTime ?? place.openTime;
  const activeCloseTime = activeBranch?.closeTime ?? place.closeTime;
  const activeOpeningSlots = activeBranch?.openingSlots ?? place.openingSlots;

  const handleSelectBranch = (branchId: string) => {
    setSelectedBranchId(branchId);
    const next = new URLSearchParams(searchParams);
    next.set('branch', branchId);
    setSearchParams(next, { replace: true });
  };

  const destinationParam =
    activeLat != null && activeLng != null
      ? `${activeLat},${activeLng}`
      : encodeURIComponent(`${place.name}, ${activeAddress}`);
  const originParam = coords ? `&origin=${coords.lat},${coords.lng}` : '';
  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1${originParam}&destination=${destinationParam}`;
  const openStatus = getPlaceOpenStatus(
    activeOpenTime,
    activeCloseTime,
    activeOpeningSlots
  );
  const hoursText = formatOpeningHoursDisplay(
    activeOpenTime,
    activeCloseTime,
    activeOpeningSlots
  );

  const handleSharePlace = async () => {
    const shareUrl = window.location.href;
    const shareText = `Gặp tý không? Ghé ${place.name} (${activeAddress}) nhé!`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${place.name} — Gặp tý không`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      toast.success('Đã copy lời mời rủ bạn kèm link quán!');
    } catch {
      toast.error('Không thể sao chép link, bạn hãy copy từ thanh địa chỉ nhé.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        to="/explore"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-amber-600 dark:text-stone-400"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại Khám phá
      </Link>

      {/* Hero Image Gallery & Header */}
      <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900">
        <div className="relative h-[300px] w-full overflow-hidden bg-stone-900 sm:h-[440px]">
          {/* Subtle blurred backdrop so non-16:9 photos fill nicely without cropping the main image */}
          <img
            src={mainImage}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
          />
          <img
            src={mainImage}
            alt={`${place.name} - ảnh ${safeIndex + 1}`}
            onClick={() => setLightboxOpen(true)}
            className="relative z-10 h-full w-full cursor-zoom-in object-contain"
          />

          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            title="Phóng to ảnh"
            className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs transition hover:bg-black/75"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Xem full</span>
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrevImage}
                aria-label="Ảnh trước"
                className="absolute top-1/2 left-3 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/80"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleNextImage}
                aria-label="Ảnh tiếp theo"
                className="absolute top-1/2 right-3 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs transition hover:bg-black/80"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <span className="absolute right-3 bottom-3 z-20 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white backdrop-blur-xs">
                {safeIndex + 1} / {images.length}
              </span>
            </>
          )}
        </div>

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto border-b border-stone-200 bg-stone-50 px-4 py-3 dark:border-stone-800 dark:bg-stone-950/60">
            {images.map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => setActiveImageIndex(idx)}
                className={`relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                  idx === safeIndex
                    ? 'border-amber-600 ring-2 ring-amber-500/30'
                    : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`${place.name} thumbnail ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        {lightboxOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="Đóng xem ảnh"
              className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevImage();
                  }}
                  aria-label="Ảnh trước"
                  className="absolute left-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextImage();
                  }}
                  aria-label="Ảnh tiếp theo"
                  className="absolute right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </>
            )}

            <img
              src={mainImage}
              alt={`${place.name} - ảnh ${safeIndex + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain"
            />
          </div>
        )}
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                {CATEGORY_LABELS[place.category]} · {activeDistrict}
                {branches.length > 1 ? ` · ${branches.length} cơ sở` : ''}
              </span>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-4xl">
                {place.name}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 rounded-xl bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                <Eye className="h-4 w-4 text-amber-600" />
                {(place.viewCount ?? 0).toLocaleString('vi-VN')} lượt xem
              </div>

              <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                <Star className="h-5 w-5 fill-current" />
                <span className="text-lg font-bold">
                  {place.avgRating.toFixed(1)}
                </span>
                <span className="text-xs opacity-80">
                  ({place.reviewCount})
                </span>
              </div>

              {user && (
                <button
                  type="button"
                  onClick={() => toggleFav.mutate(place.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                    isFavorited
                      ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`}
                  />
                  {isFavorited ? 'Đã lưu' : 'Lưu'}
                </button>
              )}
            </div>
          </div>

          <p className="mt-4 leading-relaxed text-stone-600 dark:text-stone-300">
            {place.description}
          </p>

          {branches.length > 1 && (
            <div className="mt-5 rounded-2xl border border-stone-200/80 bg-stone-50/70 p-3.5 dark:border-stone-800 dark:bg-stone-950/50">
              <p className="mb-2 text-xs font-semibold text-stone-600 dark:text-stone-400">
                Chọn cơ sở ({branches.length} cơ sở):
              </p>
              <div className="flex flex-wrap gap-2">
                {branches.map((branch) => {
                  const isActive = activeBranch?.id === branch.id;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => handleSelectBranch(branch.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        isActive
                          ? 'border-amber-500 bg-amber-600 text-white shadow-xs'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-amber-400 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
                      }`}
                    >
                      {branch.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-4 border-t border-stone-100 pt-5 text-sm sm:grid-cols-2 dark:border-stone-800">
            <div className="flex items-start gap-2.5 text-stone-600 dark:text-stone-300">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{activeAddress}</span>
            </div>

            <div className="flex items-start gap-2.5 text-stone-600 dark:text-stone-300">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div className="flex flex-wrap items-center gap-2">
                <span>Giờ mở cửa: {hoursText || 'Đang cập nhật'}</span>
                {openStatus && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${openStatus.badgeClass}`}
                  >
                    {openStatus.label}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2.5 font-medium text-stone-700 dark:text-stone-200">
              <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Giá tham khảo: {formatPriceRange(place.priceMin, place.priceMax)}
              </span>
            </div>

            <div className="flex items-start gap-2.5 text-stone-600 dark:text-stone-300">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              {activePhone ? (
                <a
                  href={`tel:${activePhone.replace(/\s+/g, '')}`}
                  className="font-semibold text-amber-700 hover:underline dark:text-amber-400"
                >
                  Hotline: {activePhone}
                </a>
              ) : (
                <span>Hotline: Đang cập nhật</span>
              )}
            </div>
          </div>

          {place.tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {place.tags.map((tag) => (
                <Link
                  key={tag.id}
                  to={`/explore?tag=${tag.slug}`}
                  className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700 hover:bg-amber-100 dark:bg-stone-800 dark:text-stone-300"
                >
                  #{tag.name}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-5 space-y-2.5 border-t border-stone-100 pt-4 dark:border-stone-800">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={googleMapsDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700"
              >
                <Navigation className="h-4 w-4" />
                Chỉ đường trên Google Maps
              </a>

              <button
                type="button"
                onClick={() => requestLocation()}
                disabled={locating}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:border-amber-500 hover:text-amber-700 disabled:opacity-60 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
              >
                <LocateFixed className="h-3.5 w-3.5 text-amber-600" />
                {locating
                  ? 'Đang lấy vị trí...'
                  : coords
                    ? 'Cập nhật vị trí xuất phát'
                    : 'Lấy vị trí hiện tại làm điểm xuất phát'}
              </button>

              <button
                type="button"
                onClick={handleSharePlace}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-900/50"
              >
                <Share2 className="h-4 w-4" />
                Rủ bạn đi cùng
              </button>

              {place.sourceUrl && (
                <a
                  href={place.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-4 py-2 text-sm font-medium text-stone-700 transition hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                >
                  <ExternalLink className="h-4 w-4 text-amber-600" />
                  Xem bài review gốc trên mạng xã hội
                </a>
              )}

              {user &&
                (user.role === 'ADMIN' ||
                  (place.createdById && place.createdById === user.id)) && (
                  <Link
                    to={`/places/${place.slug}/edit`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 transition hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                  >
                    <Pencil className="h-4 w-4 text-amber-600" />
                    Chỉnh sửa bài
                  </Link>
                )}
            </div>

            {coords && (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Điểm xuất phát hiện tại:{' '}
                <span className="font-medium text-stone-700 dark:text-stone-200">
                  {address || `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Nhúng video TikTok nếu sourceUrl là link video TikTok */}
      {(() => {
        const match = place.sourceUrl?.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/i);
        if (!match) return null;
        return (
          <section className="mt-8">
            <h2 className="mb-3 text-lg font-bold">Video review từ TikTok</h2>
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
              <iframe
                src={`https://www.tiktok.com/embed/v2/${match[1]}`}
                className="h-[540px] w-full max-w-sm border-0"
                allowFullScreen
                title="TikTok review"
              />
            </div>
          </section>
        );
      })()}

      {/* Menu Images */}
      {place.menuImages && place.menuImages.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">
            Menu quán ({place.menuImages.length} ảnh)
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {place.menuImages.map((imgUrl, idx) => (
              <button
                key={`${imgUrl}-${idx}`}
                type="button"
                onClick={() => setMenuLightboxIndex(idx)}
                className="group relative aspect-[3/4] overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md dark:border-stone-800 dark:bg-stone-900"
              >
                <img
                  src={imgUrl}
                  alt={`${place.name} menu ${idx + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              </button>
            ))}
          </div>

          {menuLightboxIndex !== null && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
              onClick={() => setMenuLightboxIndex(null)}
            >
              <button
                type="button"
                onClick={() => setMenuLightboxIndex(null)}
                aria-label="Đóng xem menu"
                className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>

              {place.menuImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuLightboxIndex((prev) =>
                        prev === null
                          ? 0
                          : (prev - 1 + place.menuImages.length) %
                            place.menuImages.length
                      );
                    }}
                    aria-label="Ảnh menu trước"
                    className="absolute left-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuLightboxIndex((prev) =>
                        prev === null
                          ? 0
                          : (prev + 1) % place.menuImages.length
                      );
                    }}
                    aria-label="Ảnh menu tiếp theo"
                    className="absolute right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              )}

              <img
                src={place.menuImages[menuLightboxIndex]}
                alt={`${place.name} menu ${menuLightboxIndex + 1}`}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain"
              />
            </div>
          )}
        </section>
      )}

      {/* Map */}
      {(activeLat != null && activeLng != null) ||
      branches.some((b) => b.latitude != null && b.longitude != null) ? (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">
            Vị trí trên bản đồ
            {branches.length > 1 ? ` (${branches.length} cơ sở)` : ''}
          </h2>
          <MapView
            places={[place]}
            heightClass="h-[320px]"
            selectedBranchId={activeBranch?.id}
            onSelectBranch={
              branches.length > 1 ? handleSelectBranch : undefined
            }
          />
        </section>
      ) : null}

      {/* Reviews */}
      <section className="mt-10 space-y-6">
        <h2 className="text-xl font-bold">
          Đánh giá từ cộng đồng ({place.reviewCount})
        </h2>

        {user ? (
          <form
            onSubmit={handleReviewSubmit}
            onPaste={handleReviewPaste}
            className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
          >
            <div className="mb-3 flex items-center gap-2">
              <span className="text-sm font-medium">Chấm điểm:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={`p-1 ${
                    star <= rating
                      ? 'text-amber-500'
                      : 'text-stone-300 dark:text-stone-700'
                  }`}
                >
                  <Star className="h-5 w-5 fill-current" />
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ trải nghiệm của bạn về đồ uống, món ăn, không gian... (có thể dán Ctrl+V ảnh trực tiếp)"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            />

            {reviewFiles.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2.5">
                {reviewFiles.map((item) => (
                  <div
                    key={item.id}
                    className="relative h-20 w-20 overflow-hidden rounded-xl border border-stone-200 bg-stone-100 dark:border-stone-700 dark:bg-stone-800"
                  >
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveReviewFile(item.id)}
                      className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-[11px] font-bold text-white hover:bg-rose-600"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            {reviewError && (
              <p className="mt-2 text-xs text-rose-500">{reviewError}</p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200">
                <Camera className="h-4 w-4 text-amber-600" />
                Thêm ảnh ({reviewFiles.length}/5)
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleReviewFileChange}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={uploadingReviewImages || createReview.isPending}
                className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
              >
                {uploadingReviewImages
                  ? 'Đang tải ảnh...'
                  : createReview.isPending
                    ? 'Đang gửi...'
                    : 'Gửi đánh giá'}
              </button>
            </div>
          </form>
        ) : (
          <div className="rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
            <Link to="/auth" className="font-semibold text-amber-600 underline">
              Đăng nhập
            </Link>{' '}
            để viết đánh giá cho địa điểm này.
          </div>
        )}

        <div className="space-y-4">
          {place.reviews && place.reviews.length > 0 ? (
            place.reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-600 text-xs font-bold text-white">
                      {rev.user.name.charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{rev.user.name}</p>
                      <p className="text-xs text-stone-400">
                        {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-500">
                      <Star className="h-4 w-4 fill-current" />
                      {rev.rating}
                    </span>
                    {(user?.id === rev.userId || user?.role === 'ADMIN') && (
                      <button
                        type="button"
                        onClick={() => deleteReview.mutate(rev.id)}
                        className="text-stone-400 hover:text-rose-500"
                        title="Xóa đánh giá"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-sm text-stone-700 dark:text-stone-300">
                  {rev.comment}
                </p>
                {rev.images && rev.images.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {rev.images.map((imgUrl, imgIdx) => (
                      <button
                        key={`${rev.id}-img-${imgIdx}`}
                        type="button"
                        onClick={() => setReviewLightboxUrl(imgUrl)}
                        className="h-20 w-20 overflow-hidden rounded-xl border border-stone-200 transition hover:opacity-90 dark:border-stone-700"
                      >
                        <img
                          src={imgUrl}
                          alt={`Ảnh đánh giá ${imgIdx + 1}`}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-stone-500">
              Chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ cảm nhận!
            </p>
          )}
        </div>
      </section>

      {/* Gợi ý cùng vibe */}
      {similarData && similarData.items.length > 0 && (
        <section className="mt-10 overflow-hidden rounded-3xl border border-stone-200/80 bg-white/85 p-5 shadow-xs backdrop-blur-xs sm:p-6 dark:border-stone-800 dark:bg-stone-900/85">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight sm:text-xl">
              <Sparkles className="h-5 w-5 text-amber-500" />
              Gợi ý cùng vibe
            </h2>
            <span className="text-xs text-stone-400">
              Di chuột để tạm dừng
            </span>
          </div>

          {/* Dây đèn trang trí Noel nhẹ nhàng */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 26"
            className="mb-4 h-5 w-full overflow-visible"
            preserveAspectRatio="none"
          >
            <path
              d="M0 4 Q200 18 400 6 T800 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-stone-300 dark:text-stone-700"
            />
            {[45, 125, 210, 295, 380, 465, 550, 635, 725].map((cx, i) => {
              const colors = ['#ef4444', '#facc15', '#22c55e', '#38bdf8'];
              return (
                <circle
                  key={cx}
                  cx={cx}
                  cy={i % 2 === 0 ? 12 : 14}
                  r="4"
                  fill={colors[i % colors.length]}
                />
              );
            })}
          </svg>

          <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
            <div
              className={`flex w-max gap-5 py-2 ${
                similarData.items.length > 1
                  ? 'animate-marquee-scroll animate-[marqueeScroll_36s_linear_infinite] hover:[animation-play-state:paused]'
                  : ''
              }`}
            >
              {(similarData.items.length > 1
                ? [...similarData.items, ...similarData.items]
                : similarData.items
              ).map((item, idx) => (
                <div
                  key={`${item.id}-${idx}`}
                  className="flex w-[270px] shrink-0 flex-col pt-3 sm:w-[290px]"
                >
                  <PlaceCard
                    place={item}
                    isFavorited={Boolean(
                      favData?.items.some((fav) => fav.id === item.id)
                    )}
                    onToggleFavorite={
                      user
                        ? (placeId) => toggleFav.mutate(placeId)
                        : undefined
                    }
                  />
                  {item.matchedVibe && (
                    <span className="mt-2.5 self-start rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300">
                      {item.matchedVibe}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {reviewLightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setReviewLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setReviewLightboxUrl(null)}
            aria-label="Đóng ảnh đánh giá"
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={reviewLightboxUrl}
            alt="Ảnh đánh giá phóng to"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
