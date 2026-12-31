import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Flag,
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
  type DuplicatePlaceMatch,
} from '../services/api';
import {
  type Category,
  CATEGORY_LABELS,
  HANOI_WARDS,
  type Place,
  REPORT_REASON_LABELS,
  type ReportStatus,
  type Role,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LocationPickerMap } from '../components/LocationPickerMap';
import {
  downloadExcelTemplate,
  parsePlacesExcelFile,
  toSlug,
  type ParsedExcelPlace,
} from '../utils/excelPlaces';

const SUGGESTED_HASHTAGS = [
  '24h',
  'Ấm cúng',
  'Yên tĩnh',
  'Vintage',
  'Lãng mạn',
  'Sống ảo',
  'Noel',
  'Chạy deadline',
  'Ăn đêm',
  'View đẹp',
  'Nhóm bạn',
];

type AdminTab = 'places' | 'pending' | 'reports' | 'reviews' | 'users';
type ImageGroup = 'space' | 'menu';
type GalleryImageItem =
  | { id: string; kind: 'pending'; file: File; previewUrl: string }
  | { id: string; kind: 'saved'; url: string };
type DragImageState = {
  group: ImageGroup;
  id: string;
};

function makeSavedGalleryItems(urls: string[]): GalleryImageItem[] {
  return urls.map((url, idx) => ({
    id: `saved-${idx}-${url}`,
    kind: 'saved' as const,
    url,
  }));
}

function revokeGalleryUrls(items: GalleryImageItem[]) {
  items.forEach((item) => {
    if (item.kind === 'pending') {
      URL.revokeObjectURL(item.previewUrl);
    }
  });
}

interface BranchDraft {
  localId: string;
  name: string;
  district: string;
  address: string;
  latitude: string;
  longitude: string;
  phone: string;
  openTime: string;
  closeTime: string;
  openingSlots: string;
  coordInput: string;
}

function createEmptyBranch(index = 1): BranchDraft {
  return {
    localId: `br-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: index === 1 ? 'Cơ sở chính' : `Cơ sở ${index}`,
    district: HANOI_WARDS[0],
    address: '',
    latitude: '',
    longitude: '',
    phone: '',
    openTime: '07:30',
    closeTime: '22:30',
    openingSlots: '',
    coordInput: '',
  };
}

export function AdminPage() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTab>('places');

  // State cho tab Địa điểm
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState<Category>('CAFE');
  const [description, setDescription] = useState('');
  const [priceMin, setPriceMin] = useState('35000');
  const [priceMax, setPriceMax] = useState('80000');
  const [tagNames, setTagNames] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [branches, setBranches] = useState<BranchDraft[]>([
    createEmptyBranch(1),
  ]);
  const [activeBranchIndex, setActiveBranchIndex] = useState(0);
  const [urlInputs, setUrlInputs] = useState<Record<ImageGroup, string>>({
    space: '',
    menu: '',
  });
  const [gallery, setGallery] = useState<Record<ImageGroup, GalleryImageItem[]>>({
    space: [],
    menu: [],
  });
  const [dragState, setDragState] = useState<DragImageState | null>(null);
  const [dragOverGroup, setDragOverGroup] = useState<ImageGroup | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);
  const [previewLightbox, setPreviewLightbox] = useState<{
    images: Array<{ src: string; label: string }>;
    index: number;
  } | null>(null);
  const [sourceUrl, setSourceUrl] = useState('');
  const [geocoding, setGeocoding] = useState(false);
  const [rawCaption, setRawCaption] = useState('');
  const [uploading, setUploading] = useState(false);
  const [excelPreview, setExcelPreview] = useState<ParsedExcelPlace[]>([]);
  const [excelDuplicates, setExcelDuplicates] = useState<
    Record<string, DuplicatePlaceMatch[]>
  >({});
  const [skippedExcelKeys, setSkippedExcelKeys] = useState<Set<string>>(
    new Set()
  );
  const [importingExcel, setImportingExcel] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<
    DuplicatePlaceMatch[]
  >([]);
  const [confirmDeletePlace, setConfirmDeletePlace] = useState<Place | null>(
    null
  );
  const [selectedPendingIds, setSelectedPendingIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [reportFilter, setReportFilter] = useState<'OPEN' | 'RESOLVED' | 'ALL'>('OPEN');

  const branchAddressesKey = branches
    .map((b) => b.address.trim())
    .filter((a) => a.length >= 5)
    .join('|');

  useEffect(() => {
    const cleanName = name.trim();
    const addresses = branchAddressesKey
      ? branchAddressesKey.split('|')
      : [];

    if (cleanName.length < 2 || addresses.length === 0) {
      setDuplicateMatches([]);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await placesApi.checkDuplicate({
          name: cleanName,
          addresses,
          excludePlaceId: editingId || undefined,
        });
        if (!cancelled) {
          setDuplicateMatches(res.matches);
        }
      } catch {
        if (!cancelled) {
          setDuplicateMatches([]);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [name, branchAddressesKey, editingId]);

  const safeBranchIndex =
    activeBranchIndex < branches.length ? activeBranchIndex : 0;
  const activeBranch = branches[safeBranchIndex] || branches[0];

  const updateBranch = (index: number, patch: Partial<BranchDraft>) => {
    setBranches((prev) =>
      prev.map((b, i) => (i === index ? { ...b, ...patch } : b))
    );
  };

  const handleAddBranch = () => {
    setBranches((prev) => {
      const next = [...prev, createEmptyBranch(prev.length + 1)];
      setActiveBranchIndex(next.length - 1);
      return next;
    });
  };

  const handleRemoveBranch = (index: number) => {
    if (branches.length <= 1) return;
    setBranches((prev) => prev.filter((_, i) => i !== index));
    setActiveBranchIndex((prev) =>
      prev >= index ? Math.max(0, prev - 1) : prev
    );
  };

  // State tìm kiếm & phân trang cho tab Địa điểm, Bài viết & Tài khoản
  const [placeSearch, setPlaceSearch] = useState('');
  const [placePage, setPlacePage] = useState(1);
  const [reviewSearch, setReviewSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const isAdmin = user?.role === 'ADMIN';

  const { data: placesData, isLoading: loadingPlaces } = useQuery({
    queryKey: ['places', 'admin', placeSearch, placePage],
    queryFn: () =>
      placesApi.list({
        q: placeSearch.trim() || undefined,
        page: placePage,
        limit: 20,
        sort: 'newest',
      }),
    enabled: isAdmin && activeTab === 'places',
  });

  const { data: pendingPlacesData, isLoading: loadingPending } = useQuery({
    queryKey: ['admin-pending-places'],
    queryFn: () => adminApi.listPendingPlaces(),
    enabled: isAdmin,
  });

  const pendingPlaces = pendingPlacesData?.items ?? [];

  const { data: reportsData, isLoading: loadingReports } = useQuery({
    queryKey: ['admin', 'reports', reportFilter],
    queryFn: () => adminApi.getReports(reportFilter),
    enabled: isAdmin,
  });

  const reportItems = reportsData?.items ?? [];
  const openReportsCount = reportsData?.openCount ?? 0;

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
    setDescription('');
    setPriceMin('35000');
    setPriceMax('80000');
    setTagNames([]);
    setTagInput('');
    setBranches([createEmptyBranch(1)]);
    setActiveBranchIndex(0);
    setGallery((prev) => {
      revokeGalleryUrls(prev.space);
      revokeGalleryUrls(prev.menu);
      return { space: [], menu: [] };
    });
    setUrlInputs({ space: '', menu: '' });
    setSourceUrl('');
    setRawCaption('');
  };

  const createPlace = useMutation({
    mutationFn: placesApi.create,
    onSuccess: () => {
      resetPlaceForm();
      toast.success('Đã thêm địa điểm mới thành công!');
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
    onError: (err: Error) => {
      toast.error(`Lỗi: ${err.message}`);
    },
  });

  const updatePlace = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      placesApi.update(id, payload),
    onSuccess: () => {
      resetPlaceForm();
      toast.success('Đã cập nhật địa điểm thành công!');
      queryClient.invalidateQueries({ queryKey: ['places'] });
    },
    onError: (err: Error) => {
      toast.error(`Lỗi cập nhật: ${err.message}`);
    },
  });

  const handleStartEdit = (place: Place) => {
    setEditingId(place.id);
    setName(place.name);
    setSlug(place.slug);
    setCategory(place.category);
    setDescription(place.description);
    setPriceMin(place.priceMin != null ? String(place.priceMin) : '');
    setPriceMax(place.priceMax != null ? String(place.priceMax) : '');
    setTagNames((place.tags || []).map((t) => t.name));
    setTagInput('');
    if (place.branches && place.branches.length > 0) {
      setBranches(
        place.branches.map((b, idx) => ({
          localId: b.id || `br-${idx}`,
          name: b.name || `Cơ sở ${idx + 1}`,
          district: b.district || HANOI_WARDS[0],
          address: b.address || '',
          latitude: b.latitude != null ? String(b.latitude) : '',
          longitude: b.longitude != null ? String(b.longitude) : '',
          phone: b.phone || '',
          openTime: b.openTime || '07:30',
          closeTime: b.closeTime || '22:30',
          openingSlots: b.openingSlots || '',
          coordInput: '',
        }))
      );
    } else {
      setBranches([
        {
          localId: `br-main-${place.id}`,
          name: 'Cơ sở chính',
          district: place.district,
          address: place.address,
          latitude: place.latitude != null ? String(place.latitude) : '',
          longitude: place.longitude != null ? String(place.longitude) : '',
          phone: place.phone || '',
          openTime: place.openTime || '07:30',
          closeTime: place.closeTime || '22:30',
          openingSlots: place.openingSlots || '',
          coordInput: '',
        },
      ]);
    }
    setActiveBranchIndex(0);
    setGallery((prev) => {
      revokeGalleryUrls(prev.space);
      revokeGalleryUrls(prev.menu);
      return {
        space: makeSavedGalleryItems(place.images || []),
        menu: makeSavedGalleryItems(place.menuImages || []),
      };
    });
    setUrlInputs({ space: '', menu: '' });
    setSourceUrl(place.sourceUrl || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const approvePlace = useMutation({
    mutationFn: placesApi.approve,
    onSuccess: (approved) => {
      setSelectedPendingIds((prev) => prev.filter((id) => id !== approved.id));
      queryClient.invalidateQueries({ queryKey: ['admin-pending-places'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
      toast.success(`Đã duyệt và đăng "${approved.name}"!`);
    },
    onError: (err: Error) => {
      toast.error(`Lỗi duyệt bài: ${err.message}`);
    },
  });

  const bulkApproveMutation = useMutation({
    mutationFn: adminApi.bulkApprovePlaces,
    onSuccess: (res) => {
      setSelectedPendingIds([]);
      queryClient.invalidateQueries({ queryKey: ['admin-pending-places'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
      toast.success(res.message);
    },
    onError: (err: Error) => {
      toast.error(`Lỗi duyệt hàng loạt: ${err.message}`);
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: adminApi.bulkDeletePlaces,
    onSuccess: (res) => {
      setSelectedPendingIds([]);
      setConfirmBulkDelete(false);
      queryClient.invalidateQueries({ queryKey: ['admin-pending-places'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
      toast.info(res.message);
    },
    onError: (err: Error) => {
      toast.error(`Lỗi xóa hàng loạt: ${err.message}`);
    },
  });

  const deletePlace = useMutation({
    mutationFn: placesApi.remove,
    onSuccess: (_data, deletedId) => {
      if (editingId === deletedId) {
        resetPlaceForm();
      }
      setConfirmDeletePlace(null);
      queryClient.invalidateQueries({ queryKey: ['places'] });
      queryClient.invalidateQueries({ queryKey: ['admin-pending-places'] });
      toast.info('Đã xóa địa điểm.');
    },
    onError: (err: Error) => {
      toast.error(`Lỗi xóa địa điểm: ${err.message}`);
    },
  });

  const deleteReview = useMutation({
    mutationFn: reviewsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
      toast.info('Đã xóa bài viết đánh giá.');
    },
    onError: (err: Error) => {
      toast.error(`Lỗi xóa đánh giá: ${err.message}`);
    },
  });

  const updateReportStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReportStatus }) =>
      adminApi.updateReportStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      toast.success('Đã cập nhật trạng thái báo lỗi.');
    },
    onError: (err: Error) => {
      toast.error(`Lỗi cập nhật báo lỗi: ${err.message}`);
    },
  });

  const deleteReport = useMutation({
    mutationFn: adminApi.deleteReport,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      toast.info('Đã xóa báo lỗi.');
    },
    onError: (err: Error) => {
      toast.error(`Lỗi xóa báo lỗi: ${err.message}`);
    },
  });

  const updateUserRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      adminApi.updateUserRole(id, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast.success('Đã cập nhật quyền tài khoản.');
    },
    onError: (err: Error) => {
      toast.error(`Lỗi cập nhật quyền: ${err.message}`);
    },
  });

  const deleteUser = useMutation({
    mutationFn: adminApi.deleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast.info('Đã xóa tài khoản.');
    },
    onError: (err: Error) => {
      toast.error(`Lỗi xóa tài khoản: ${err.message}`);
    },
  });

  const parseCaption = useMutation({
    mutationFn: adminApi.parseCaption,
    onSuccess: (res) => {
      const p = res.parsed;
      setName(p.name);
      setSlug(p.slug);
      setCategory(p.category);
      if (p.branches && p.branches.length > 0) {
        setBranches(
          p.branches.map((b, idx) => ({
            localId: `br-parsed-${Date.now()}-${idx}`,
            name: b.name || `Cơ sở ${idx + 1}`,
            district: b.district || p.district,
            address: b.address || p.address,
            latitude: '',
            longitude: '',
            phone: b.phone || p.phone || '',
            openTime: b.openTime || p.openTime,
            closeTime: b.closeTime || p.closeTime,
            openingSlots: b.openingSlots || p.openingSlots || '',
            coordInput: '',
          }))
        );
      } else {
        updateBranch(0, {
          district: p.district,
          address: p.address,
          openTime: p.openTime,
          closeTime: p.closeTime,
          openingSlots: p.openingSlots || '',
          phone: p.phone || '',
        });
      }
      setActiveBranchIndex(0);
      setPriceMin(String(p.priceMin));
      setPriceMax(String(p.priceMax));
      setDescription(p.description);
      if (p.sourceUrl) setSourceUrl(p.sourceUrl);
      const branchNote =
        p.branches && p.branches.length > 1
          ? ` (đã tách ${p.branches.length} cơ sở)`
          : '';
      toast.success(
        res.engine === 'gemini'
          ? `Đã dùng Gemini AI bóc tách và điền sẵn thông tin${branchNote}!`
          : `Đã tự động bóc tách thông tin từ caption${branchNote}!`
      );
    },
    onError: (err: Error) => {
      toast.error(`Lỗi phân tích caption: ${err.message}`);
    },
  });

  const handleExcelFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const parsed = await parsePlacesExcelFile(file);
      if (parsed.length === 0) {
        toast.info('Không tìm thấy dòng địa điểm nào trong file.');
        return;
      }
      setExcelPreview(parsed);
      let dupMap: Record<string, DuplicatePlaceMatch[]> = {};
      const autoSkipped = new Set<string>();
      try {
        const dupRes = await placesApi.checkDuplicateBatch(
          parsed.map((p) => ({
            name: p.name,
            addresses: p.branches.map((b) => b.address),
          }))
        );
        parsed.forEach((p, idx) => {
          const matches = dupRes.results[idx]?.matches || [];
          if (matches.length > 0) {
            dupMap[p.key] = matches;
            autoSkipped.add(p.key);
          }
        });
      } catch {
        dupMap = {};
      }
      setExcelDuplicates(dupMap);
      setSkippedExcelKeys(autoSkipped);

      const validCount = parsed.filter(
        (p) => p.errors.length === 0 && !autoSkipped.has(p.key)
      ).length;
      const dupCount = autoSkipped.size;
      toast.success(
        dupCount > 0
          ? `Đã đọc ${parsed.length} địa điểm từ Excel (${validCount} mới, ${dupCount} nghi trùng với quán đã có).`
          : `Đã đọc ${parsed.length} địa điểm từ Excel (${validCount} hợp lệ). Hãy kiểm tra lại trước khi import.`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không đọc được file Excel.'
      );
    }
  };

  const handleLoadExcelRowToForm = (item: ParsedExcelPlace) => {
    setEditingId(null);
    setName(item.name);
    setSlug(item.slug);
    setCategory(item.category);
    setDescription(item.description);
    setPriceMin(String(item.priceMin));
    setPriceMax(String(item.priceMax));
    setGallery((prev) => {
      revokeGalleryUrls(prev.space);
      revokeGalleryUrls(prev.menu);
      return {
        space: makeSavedGalleryItems(item.images),
        menu: makeSavedGalleryItems(item.menuImages),
      };
    });
    setSourceUrl(item.sourceUrl || '');
    setBranches(
      item.branches.map((b, idx) => ({
        localId: `br-xls-${Date.now()}-${idx}`,
        name: b.name,
        district: b.district || HANOI_WARDS[0],
        address: b.address,
        latitude: b.latitude != null ? String(b.latitude) : '',
        longitude: b.longitude != null ? String(b.longitude) : '',
        phone: b.phone || '',
        openTime: b.openTime || '07:30',
        closeTime: b.closeTime || '22:30',
        openingSlots: b.openingSlots || '',
        coordInput: '',
      }))
    );
    setActiveBranchIndex(0);
    toast.info(
      `Đã đưa "${item.name}" vào form bên dưới để bạn chỉnh sửa/ghim ảnh.`
    );
  };

  const toggleSkipExcelRow = (key: string) => {
    setSkippedExcelKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleImportValidExcel = async () => {
    const validItems = excelPreview.filter(
      (item) => item.errors.length === 0 && !skippedExcelKeys.has(item.key)
    );
    if (validItems.length === 0) {
      toast.error('Không có dòng hợp lệ nào để import.');
      return;
    }

    setImportingExcel(true);
    let successCount = 0;
    const remaining: ParsedExcelPlace[] = [];

    for (const item of excelPreview) {
      if (item.errors.length > 0 || skippedExcelKeys.has(item.key)) {
        remaining.push(item);
        continue;
      }

      const primary = item.branches[0];
      try {
        await placesApi.create({
          name: item.name,
          slug: item.slug,
          category: item.category,
          district: primary.district,
          address: primary.address,
          latitude: primary.latitude,
          longitude: primary.longitude,
          phone: primary.phone,
          description: item.description,
          priceMin: item.priceMin,
          priceMax: item.priceMax,
          openTime: primary.openTime,
          closeTime: primary.closeTime,
          openingSlots: primary.openingSlots,
          branches: item.branches,
          images: item.images,
          menuImages: item.menuImages,
          sourceUrl: item.sourceUrl,
        });
        successCount += 1;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Lỗi khi lưu lên server';
        remaining.push({ ...item, errors: [msg] });
      }
    }

    setImportingExcel(false);
    setExcelPreview(remaining);
    if (successCount > 0) {
      queryClient.invalidateQueries({ queryKey: ['places'] });
      toast.success(`Đã import thành công ${successCount} địa điểm!`);
    }
    if (remaining.length > 0) {
      toast.info(
        `Còn ${remaining.length} địa điểm chưa import do lỗi hoặc thiếu thông tin.`
      );
    }
  };

  const openGroupPreview = (group: ImageGroup, clickedIndex: number) => {
    const items = gallery[group].map((item, idx) =>
      item.kind === 'pending'
        ? { src: item.previewUrl, label: item.file.name || 'Ảnh vừa dán' }
        : { src: item.url, label: `Ảnh ${idx + 1}` }
    );
    if (items.length === 0) return;
    setPreviewLightbox({
      images: items,
      index: Math.max(0, Math.min(clickedIndex, items.length - 1)),
    });
  };

  const addFilesToPending = (
    group: ImageGroup,
    files: File[],
    sourceLabel = 'chọn'
  ) => {
    if (files.length === 0) return;

    const nextItems: GalleryImageItem[] = files.map((file, idx) => {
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
        kind: 'pending' as const,
        file: normalizedFile,
        previewUrl: URL.createObjectURL(normalizedFile),
      };
    });

    setGallery((prev) => ({
      ...prev,
      [group]: [...prev[group], ...nextItems],
    }));
    const groupLabel = group === 'space' ? 'Ảnh không gian' : 'Ảnh menu';
    toast.info(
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

  const handleRemoveGalleryItem = (group: ImageGroup, id: string) => {
    const target = gallery[group].find((item) => item.id === id);
    if (!target) return;

    if (target.kind === 'pending') {
      URL.revokeObjectURL(target.previewUrl);
    } else {
      toast.info(
        editingId
          ? 'Đã gỡ ảnh khỏi danh sách (ảnh trên Cloudinary sẽ được dọn khi bạn bấm Lưu thay đổi).'
          : 'Đã gỡ ảnh khỏi danh sách.'
      );
    }

    setGallery((prev) => ({
      ...prev,
      [group]: prev[group].filter((item) => item.id !== id),
    }));
  };

  const handleAddImageUrl = (group: ImageGroup) => {
    const trimmed = urlInputs[group].trim();
    if (!trimmed) return;
    setGallery((prev) => {
      if (
        prev[group].some((item) => item.kind === 'saved' && item.url === trimmed)
      ) {
        return prev;
      }
      const nextItem: GalleryImageItem = {
        id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'saved',
        url: trimmed,
      };
      return { ...prev, [group]: [...prev[group], nextItem] };
    });
    setUrlInputs((prev) => ({ ...prev, [group]: '' }));
  };

  const moveImageBetweenGroups = (
    fromGroup: ImageGroup,
    toGroup: ImageGroup,
    itemId: string,
    targetIndex?: number
  ) => {
    if (fromGroup === toGroup) return;

    setGallery((prev) => {
      const target = prev[fromGroup].find((item) => item.id === itemId);
      if (!target) return prev;
      const nextFrom = prev[fromGroup].filter((item) => item.id !== itemId);
      const nextTo = [...prev[toGroup]];
      if (
        targetIndex !== undefined &&
        targetIndex >= 0 &&
        targetIndex <= nextTo.length
      ) {
        nextTo.splice(targetIndex, 0, target);
      } else {
        nextTo.push(target);
      }
      return {
        ...prev,
        [fromGroup]: nextFrom,
        [toGroup]: nextTo,
      };
    });

    const toLabel = toGroup === 'space' ? 'Ảnh không gian' : 'Ảnh menu';
    toast.info(`Đã chuyển ảnh sang mục ${toLabel}.`);
  };

  const reorderImageInGroup = (
    group: ImageGroup,
    fromId: string,
    toId: string
  ) => {
    if (fromId === toId) return;
    setGallery((prev) => {
      const list = [...prev[group]];
      const fromIdx = list.findIndex((item) => item.id === fromId);
      const toIdx = list.findIndex((item) => item.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, [group]: list };
    });
  };

  const handleApplyCoordOrMapLink = async () => {
    const branchIdx = safeBranchIndex;
    const targetBranch = activeBranch;
    const text = targetBranch.coordInput.trim();
    if (!text) return;

    // 1. Link Google Maps (rút gọn maps.app.goo.gl hoặc link đầy đủ google.com/maps/...)
    if (/^https?:\/\//i.test(text)) {
      setGeocoding(true);
      try {
        const res = await adminApi.resolveMapLink(text);
        const branchPatch: Partial<BranchDraft> = {
          latitude: res.latitude.toFixed(6),
          longitude: res.longitude.toFixed(6),
          coordInput: '',
        };

        const filledParts: string[] = ['tọa độ'];
        if (res.name && !name.trim()) {
          setName(res.name);
          filledParts.push('tên quán');
        }
        if (res.slug && !slug.trim()) {
          setSlug(res.slug);
        }
        if (res.category && !name.trim()) {
          setCategory(res.category);
        }
        if (res.address && !targetBranch.address.trim()) {
          branchPatch.address = res.address;
          filledParts.push('địa chỉ');
        }
        if (res.districtHint && !targetBranch.address.trim()) {
          const norm = (s: string) =>
            s
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/đ/g, 'd')
              .toLowerCase();
          const hintNorm = norm(res.districtHint).replace(
            /^(phuong|xa|quan|huyen|thi xa)\s+/i,
            ''
          );
          const matchedWard = HANOI_WARDS.find((w) =>
            norm(w).includes(hintNorm)
          );
          if (matchedWard) {
            branchPatch.district = matchedWard;
            filledParts.push('phường/xã');
          }
        }

        updateBranch(branchIdx, branchPatch);
        toast.success(
          `Đã lấy ${filledParts.join(', ')} cho ${targetBranch.name} (${res.latitude}, ${res.longitude})!`
        );
      } catch (err) {
        toast.error(
          err instanceof Error
            ? err.message
            : 'Không đọc được tọa độ từ link Google Maps này.'
        );
      } finally {
        setGeocoding(false);
      }
      return;
    }

    // 2. Dạng cặp tọa độ trực tiếp (VD: 21.0235, 105.8271)
    const pairMatch = text.match(/(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)/);
    if (pairMatch) {
      const lat = Number(pairMatch[1]);
      const lng = Number(pairMatch[2]);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        updateBranch(branchIdx, {
          latitude: lat.toFixed(6),
          longitude: lng.toFixed(6),
          coordInput: '',
        });
        toast.success(
          `Đã ghim đúng tọa độ (${lat.toFixed(5)}, ${lng.toFixed(5)})!`
        );
        return;
      }
    }

    toast.error(
      'Không đọc được tọa độ. Hãy dán cặp số (VD: 21.0235, 105.8271) hoặc link Google Maps.'
    );
  };

  const handleGeocodeAddress = async () => {
    const branchIdx = safeBranchIndex;
    const targetBranch = activeBranch;
    const rawAddr = (targetBranch.address || name).trim();
    if (!rawAddr) {
      toast.info('Vui lòng nhập địa chỉ hoặc tên quán trước khi tìm tọa độ.');
      return;
    }

    setGeocoding(true);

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

    const districtShort = targetBranch.district
      .replace(/^(Phường|Xã)\s+/i, '')
      .trim();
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
              updateBranch(branchIdx, {
                latitude: Number(best.location.y).toFixed(6),
                longitude: Number(best.location.x).toFixed(6),
              });
              toast.success(
                `Đã nhảy tới: ${best.address || q} (có thể click lại bản đồ để chỉnh chính xác).`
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
            updateBranch(branchIdx, {
              latitude: Number(coords[1]).toFixed(6),
              longitude: Number(coords[0]).toFixed(6),
            });
            toast.success(
              `Đã nhảy tới vị trí gần đúng (${feat?.properties?.street || feat?.properties?.name || normalizedAddr}).`
            );
            return;
          }
        }
      } catch {
        // Chuyển tiếp sang Nominatim
      }

      // 3. Dự phòng qua Nominatim
      for (const q of [...nominatimQueries, `${targetBranch.district}, Hà Nội`]) {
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
            updateBranch(branchIdx, {
              latitude: Number(nomList[0].lat).toFixed(6),
              longitude: Number(nomList[0].lon).toFixed(6),
            });
            toast.success(
              `Đã nhảy tới: ${nomList[0].display_name || q} (có thể click lại bản đồ để chỉnh chính xác).`
            );
            return;
          }
        } catch {
          // Tiếp tục thử query/dịch vụ tiếp theo
        }
      }

      toast.error(
        'Không tìm thấy tọa độ tự động. Bạn có thể kéo bản đồ và click trực tiếp để ghim.'
      );
    } finally {
      setGeocoding(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const invalidBranchIdx = branches.findIndex(
      (b) => !b.name.trim() || !b.district.trim() || b.address.trim().length < 5
    );
    if (invalidBranchIdx !== -1) {
      setActiveBranchIndex(invalidBranchIdx);
      toast.error(
        `Vui lòng điền đầy đủ tên cơ sở, phường/xã và địa chỉ cho Cơ sở ${invalidBranchIdx + 1}.`
      );
      return;
    }

    const formattedBranches = branches.map((b) => {
      const latNum = b.latitude.trim() ? Number(b.latitude) : undefined;
      const lngNum = b.longitude.trim() ? Number(b.longitude) : undefined;
      return {
        name: b.name.trim(),
        district: b.district.trim(),
        address: b.address.trim(),
        latitude:
          latNum !== undefined && !Number.isNaN(latNum) ? latNum : undefined,
        longitude:
          lngNum !== undefined && !Number.isNaN(lngNum) ? lngNum : undefined,
        phone: b.phone.trim() || undefined,
        openTime: b.openTime.trim() || undefined,
        closeTime: b.closeTime.trim() || undefined,
        openingSlots: b.openingSlots.trim() || undefined,
      };
    });

    const primaryBranch = formattedBranches[0];

    const pendingItems = [...gallery.space, ...gallery.menu].filter(
      (item): item is Extract<GalleryImageItem, { kind: 'pending' }> =>
        item.kind === 'pending'
    );

    const uploadedUrlById = new Map<string, string>();
    if (pendingItems.length > 0) {
      setUploading(true);
      toast.info(`Đang tải ${pendingItems.length} ảnh lên Cloudinary...`);
      try {
        const results = await Promise.all(
          pendingItems.map(async (item) => {
            const res = await uploadApi.uploadImage(item.file);
            return { id: item.id, url: res.url };
          })
        );
        results.forEach(({ id, url }) => {
          if (url) uploadedUrlById.set(id, url);
        });
      } catch (err) {
        setUploading(false);
        toast.error(
          err instanceof Error
            ? `Lỗi tải ảnh lên Cloudinary: ${err.message}`
            : 'Lỗi tải ảnh lên Cloudinary.'
        );
        return;
      }
      setUploading(false);
    }

    const resolveGroupUrls = (items: GalleryImageItem[], inputVal: string) => {
      const urls = items
        .map((item) =>
          item.kind === 'saved' ? item.url : uploadedUrlById.get(item.id) || ''
        )
        .filter(Boolean);
      const trimmed = inputVal.trim();
      if (trimmed && !urls.includes(trimmed)) {
        urls.push(trimmed);
      }
      return urls;
    };

    const finalSpaceImages = resolveGroupUrls(gallery.space, urlInputs.space);
    const finalMenuImages = resolveGroupUrls(gallery.menu, urlInputs.menu);

    const resolvedSlug =
      slug.trim() || toSlug(name) || `dia-diem-${Date.now()}`;
    const pendingTag = tagInput.replace(/^#+/, '').trim();
    const finalTagNames =
      pendingTag &&
      !tagNames.some((t) => t.toLowerCase() === pendingTag.toLowerCase())
        ? [...tagNames, pendingTag]
        : tagNames;

    const has24hBranch = formattedBranches.some(
      (b) =>
        b.openTime === '00:00' &&
        (b.closeTime === '00:00' || b.closeTime === '24:00') &&
        !b.openingSlots
    );
    const resolvedTags = [...finalTagNames];
    if (
      has24hBranch &&
      !resolvedTags.some((t) => t.toLowerCase() === '24h')
    ) {
      resolvedTags.push('24h');
    }

    const payload = {
      name,
      slug: resolvedSlug,
      category,
      district: primaryBranch.district,
      address: primaryBranch.address,
      latitude: primaryBranch.latitude,
      longitude: primaryBranch.longitude,
      phone: primaryBranch.phone,
      description,
      priceMin: Number(priceMin) || 0,
      priceMax: Number(priceMax) || 0,
      openTime: primaryBranch.openTime,
      closeTime: primaryBranch.closeTime,
      openingSlots: primaryBranch.openingSlots,
      branches: formattedBranches,
      tagNames: resolvedTags,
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
        <div className="inline-flex flex-wrap self-start rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-800 dark:bg-stone-900">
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
            onClick={() => setActiveTab('pending')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeTab === 'pending'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            <Clock className="h-4 w-4" />
            Chờ duyệt
            {pendingPlaces.length > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                  activeTab === 'pending'
                    ? 'bg-white text-amber-700'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {pendingPlaces.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              activeTab === 'reports'
                ? 'bg-amber-600 text-white'
                : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
            }`}
          >
            <Flag className="h-4 w-4" />
            Báo lỗi
            {openReportsCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                  activeTab === 'reports'
                    ? 'bg-white text-amber-700'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {openReportsCount}
              </span>
            )}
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

          {/* Import từ Excel */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Import hàng loạt từ file Excel (.xlsx / .csv)
                </h2>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  Chọn file để xem trước và kiểm tra từng dòng trước khi lưu vào hệ thống.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadExcelTemplate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải file mẫu (.xlsx)
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700">
                  <Upload className="h-3.5 w-3.5" />
                  Chọn file Excel
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleExcelFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {excelPreview.length > 0 && (
              <div className="mt-4 space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Xem trước: {excelPreview.length} quán (
                    <span className="text-emerald-600">
                      {
                        excelPreview.filter(
                          (i) =>
                            i.errors.length === 0 &&
                            !skippedExcelKeys.has(i.key)
                        ).length
                      }{' '}
                      sẽ import
                    </span>
                    {Object.keys(excelDuplicates).length > 0 && (
                      <>
                        {' · '}
                        <span className="text-amber-600">
                          {Object.keys(excelDuplicates).length} nghi trùng
                        </span>
                      </>
                    )}
                    {excelPreview.some((i) => i.errors.length > 0) && (
                      <>
                        {' · '}
                        <span className="text-rose-600">
                          {excelPreview.filter((i) => i.errors.length > 0).length} cần sửa
                        </span>
                      </>
                    )}
                    )
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setExcelPreview([]);
                        setExcelDuplicates({});
                        setSkippedExcelKeys(new Set());
                      }}
                      className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300"
                    >
                      Đóng bảng
                    </button>
                    <button
                      type="button"
                      disabled={
                        importingExcel ||
                        excelPreview.every(
                          (i) =>
                            i.errors.length > 0 || skippedExcelKeys.has(i.key)
                        )
                      }
                      onClick={handleImportValidExcel}
                      className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50"
                    >
                      {importingExcel
                        ? 'Đang import...'
                        : `Import ${
                            excelPreview.filter(
                              (i) =>
                                i.errors.length === 0 &&
                                !skippedExcelKeys.has(i.key)
                            ).length
                          } quán đã chọn`}
                    </button>
                  </div>
                </div>

                <div className="max-h-80 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Tên quán</th>
                        <th className="px-3 py-2 font-semibold">Loại</th>
                        <th className="px-3 py-2 font-semibold">Địa chỉ / Cơ sở</th>
                        <th className="px-3 py-2 font-semibold">Trạng thái</th>
                        <th className="px-3 py-2 text-right font-semibold">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                      {excelPreview.map((item) => (
                        <tr
                          key={item.key}
                          className="hover:bg-stone-50 dark:hover:bg-stone-950/50"
                        >
                          <td className="px-3 py-2 font-medium text-stone-900 dark:text-stone-100">
                            <div>{item.name || '(Chưa có tên)'}</div>
                            <div className="text-[11px] text-stone-400">
                              {item.slug}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {CATEGORY_LABELS[item.category]}
                          </td>
                          <td className="px-3 py-2 text-stone-600 dark:text-stone-300">
                            <div>
                              {item.branches[0]?.district} · {item.branches[0]?.address}
                            </div>
                            {item.branches.length > 1 && (
                              <span className="text-[11px] font-semibold text-amber-600">
                                +{item.branches.length - 1} cơ sở khác
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {item.errors.length > 0 ? (
                              <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                {item.errors.join('; ')}
                              </span>
                            ) : excelDuplicates[item.key]?.length ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                  <AlertTriangle className="h-3 w-3" />
                                  {skippedExcelKeys.has(item.key)
                                    ? 'Đã bỏ qua (nghi trùng)'
                                    : 'Vẫn import (nghi trùng)'}
                                </span>
                                <div className="text-[11px] text-amber-700 dark:text-amber-300">
                                  Giống:{' '}
                                  <Link
                                    to={`/places/${excelDuplicates[item.key][0].slug}`}
                                    target="_blank"
                                    className="underline hover:text-amber-900"
                                  >
                                    {excelDuplicates[item.key][0].name}
                                  </Link>{' '}
                                  ({excelDuplicates[item.key][0].address})
                                </div>
                              </div>
                            ) : (
                              <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                Hợp lệ
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {item.errors.length === 0 &&
                                excelDuplicates[item.key]?.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => toggleSkipExcelRow(item.key)}
                                    className="rounded-lg border border-amber-300 px-2 py-1 text-[11px] font-semibold text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                                  >
                                    {skippedExcelKeys.has(item.key)
                                      ? 'Vẫn import'
                                      : 'Bỏ qua'}
                                  </button>
                                )}
                              <button
                                type="button"
                                onClick={() => handleLoadExcelRowToForm(item)}
                                className="rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:text-stone-200"
                              >
                                Đưa vào form
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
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
                  onClick={() => resetPlaceForm()}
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
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setName(nextName);
                    if (!editingId) {
                      setSlug(toSlug(nextName));
                    }
                  }}
                  placeholder="VD: Cà Phê Đinh"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                />
                {name.trim() && (
                  <p className="mt-1 text-[11px] text-stone-400">
                    Link tự động: /places/{slug || toSlug(name)}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Hashtag / Vibe (giúp tìm kiếm tốt hơn)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        const clean = tagInput.replace(/^#+/, '').trim();
                        if (
                          clean &&
                          !tagNames.some(
                            (t) => t.toLowerCase() === clean.toLowerCase()
                          )
                        ) {
                          setTagNames((prev) => [...prev, clean]);
                        }
                        setTagInput('');
                      }
                    }}
                    placeholder="Gõ hashtag (VD: Yên tĩnh, Noel...) rồi Enter"
                    className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-950"
                  />
                  {tagInput.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const clean = tagInput.replace(/^#+/, '').trim();
                        if (
                          clean &&
                          !tagNames.some(
                            (t) => t.toLowerCase() === clean.toLowerCase()
                          )
                        ) {
                          setTagNames((prev) => [...prev, clean]);
                        }
                        setTagInput('');
                      }}
                      className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                    >
                      Thêm
                    </button>
                  )}
                </div>

                {tagNames.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {tagNames.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                      >
                        #{t}
                        <button
                          type="button"
                          onClick={() =>
                            setTagNames((prev) => prev.filter((x) => x !== t))
                          }
                          className="rounded-full p-0.5 hover:bg-amber-200/70 dark:hover:bg-amber-900"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SUGGESTED_HASHTAGS.filter(
                    (s) =>
                      !tagNames.some((t) => t.toLowerCase() === s.toLowerCase())
                  ).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setTagNames((prev) => [...prev, s])}
                      className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-stone-600 transition hover:border-amber-400 hover:text-amber-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
                    >
                      + #{s}
                    </button>
                  ))}
                </div>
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

              <div className="sm:col-span-2 rounded-2xl border border-stone-200 bg-stone-50/70 p-4 dark:border-stone-800 dark:bg-stone-950/40">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-stone-800 dark:text-stone-100">
                      Các cơ sở ({branches.length})
                    </h3>
                    <p className="text-[11px] text-stone-500">
                      Nếu quán có nhiều chi nhánh, bấm &quot;+ Thêm cơ sở&quot; để nhập địa chỉ, tọa độ, hotline và giờ mở riêng cho từng cơ sở.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBranch}
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm cơ sở
                  </button>
                </div>

                <div className="mb-4 flex flex-wrap gap-2">
                  {branches.map((b, idx) => (
                    <div
                      key={b.localId}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        idx === safeBranchIndex
                          ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/50 dark:text-amber-200'
                          : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveBranchIndex(idx)}
                        className="text-left"
                      >
                        {b.name.trim() || `Cơ sở ${idx + 1}`}
                      </button>
                      {branches.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveBranch(idx)}
                          title="Xóa cơ sở này"
                          className="ml-1 rounded-full p-0.5 text-stone-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/60"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                      Tên cơ sở <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={activeBranch.name}
                      onChange={(e) =>
                        updateBranch(safeBranchIndex, { name: e.target.value })
                      }
                      placeholder="VD: Cơ sở 1 - Nguyễn Ngọc Vũ"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                      Số hotline cơ sở
                    </label>
                    <input
                      type="text"
                      value={activeBranch.phone}
                      onChange={(e) =>
                        updateBranch(safeBranchIndex, { phone: e.target.value })
                      }
                      placeholder="VD: 0357 431 668"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                      Phường / Xã <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      list="hanoi-areas"
                      value={activeBranch.district}
                      onChange={(e) =>
                        updateBranch(safeBranchIndex, {
                          district: e.target.value,
                        })
                      }
                      placeholder="VD: Phường Hoàn Kiếm..."
                      className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                    />
                    <datalist id="hanoi-areas">
                      {HANOI_WARDS.map((w) => (
                        <option key={w} value={w} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                      Địa chỉ chi tiết <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={activeBranch.address}
                      onChange={(e) =>
                        updateBranch(safeBranchIndex, {
                          address: e.target.value,
                        })
                      }
                      placeholder="VD: 15 Hàng Tre, Phường Hoàn Kiếm, Hà Nội"
                      className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                    />
                  </div>

                  {(() => {
                    const is24h =
                      activeBranch.openTime === '00:00' &&
                      (activeBranch.closeTime === '00:00' ||
                        activeBranch.closeTime === '24:00') &&
                      !activeBranch.openingSlots.trim();

                    const select24h = () => {
                      updateBranch(safeBranchIndex, {
                        openTime: '00:00',
                        closeTime: '00:00',
                        openingSlots: '',
                      });
                      setTagNames((prev) =>
                        prev.some((t) => t.toLowerCase() === '24h')
                          ? prev
                          : [...prev, '24h']
                      );
                    };

                    const selectCustomHours = () => {
                      if (!is24h) return;
                      updateBranch(safeBranchIndex, {
                        openTime: '07:30',
                        closeTime: '22:30',
                      });
                      const otherHas24h = branches.some(
                        (b, idx) =>
                          idx !== safeBranchIndex &&
                          b.openTime === '00:00' &&
                          (b.closeTime === '00:00' ||
                            b.closeTime === '24:00') &&
                          !b.openingSlots.trim()
                      );
                      if (!otherHas24h) {
                        setTagNames((prev) =>
                          prev.filter((t) => t.toLowerCase() !== '24h')
                        );
                      }
                    };

                    return (
                      <>
                        <div className="sm:col-span-2">
                          <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                            Chế độ giờ mở cửa
                          </label>
                          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 dark:border-stone-700 dark:bg-stone-900">
                            <button
                              type="button"
                              onClick={selectCustomHours}
                              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                                !is24h
                                  ? 'bg-amber-600 text-white shadow-xs'
                                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
                              }`}
                            >
                              Tùy chỉnh
                            </button>
                            <button
                              type="button"
                              onClick={select24h}
                              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                                is24h
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-300 dark:hover:text-white'
                              }`}
                            >
                              Mở 24h
                            </button>
                          </div>
                          {is24h && (
                            <p className="mt-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              Cơ sở này hoạt động 24/7 và đã tự động gắn hashtag #24h.
                            </p>
                          )}
                        </div>

                        {!is24h && (
                          <>
                            <div>
                              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                                Giờ mở cửa (ca chính)
                              </label>
                              <input
                                type="time"
                                value={activeBranch.openTime}
                                onChange={(e) =>
                                  updateBranch(safeBranchIndex, {
                                    openTime: e.target.value,
                                  })
                                }
                                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                              />
                            </div>

                            <div>
                              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                                Giờ đóng cửa (ca chính)
                              </label>
                              <input
                                type="time"
                                value={activeBranch.closeTime}
                                onChange={(e) =>
                                  updateBranch(safeBranchIndex, {
                                    closeTime: e.target.value,
                                  })
                                }
                                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                              />
                            </div>

                            <div className="sm:col-span-2">
                              <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                                Nhiều khung giờ mở cửa trong ngày (không bắt buộc)
                              </label>
                              <input
                                type="text"
                                value={activeBranch.openingSlots}
                                onChange={(e) =>
                                  updateBranch(safeBranchIndex, {
                                    openingSlots: e.target.value,
                                  })
                                }
                                placeholder="VD: 10:30-14:00, 17:30-22:30 (để trống nếu chỉ mở 1 khung giờ liên tục)"
                                className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm outline-none dark:border-stone-700 dark:bg-stone-900"
                              />
                            </div>
                          </>
                        )}
                      </>
                    );
                  })()}

                  <div className="sm:col-span-2">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                        Đánh dấu vị trí {activeBranch.name || `Cơ sở ${safeBranchIndex + 1}`} trên bản đồ{' '}
                        {activeBranch.latitude && activeBranch.longitude && (
                          <span className="ml-1 font-normal text-amber-600 dark:text-amber-400">
                            ({activeBranch.latitude}, {activeBranch.longitude})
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
                      key={activeBranch.localId}
                      latitude={
                        activeBranch.latitude
                          ? Number(activeBranch.latitude)
                          : undefined
                      }
                      longitude={
                        activeBranch.longitude
                          ? Number(activeBranch.longitude)
                          : undefined
                      }
                      onChange={(lat, lng) => {
                        updateBranch(safeBranchIndex, {
                          latitude: String(lat),
                          longitude: String(lng),
                        });
                      }}
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={activeBranch.coordInput}
                        onChange={(e) =>
                          updateBranch(safeBranchIndex, {
                            coordInput: e.target.value,
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleApplyCoordOrMapLink();
                          }
                        }}
                        placeholder="Dán tọa độ (21.0235, 105.8271) hoặc link Google Maps của cơ sở này..."
                        className="min-w-[220px] flex-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none dark:border-stone-700 dark:bg-stone-900"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoordOrMapLink}
                        className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                      >
                        Áp dụng tọa độ
                      </button>
                    </div>
                  </div>
                </div>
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
              const groupItems = gallery[group];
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
                        dragState.id
                      );
                    }
                    setDragState(null);
                    setDragOverGroup(null);
                    setDragOverItemId(null);
                  }}
                  className={`rounded-2xl border border-dashed p-3.5 transition focus-within:border-amber-500 ${
                    isDropTarget
                      ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-400/40 dark:border-amber-500 dark:bg-amber-950/30'
                      : 'border-stone-300 bg-stone-50/60 dark:border-stone-700 dark:bg-stone-950/40'
                  }`}
                >
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                      {title} ({groupItems.length} ảnh — chọn nhiều ảnh, dán URL hoặc bấm Ctrl+V)
                    </label>
                    <span className="text-[11px] text-stone-400">
                      Kéo thả để sắp xếp thứ tự hoặc chuyển sang {isSpace ? 'Menu' : 'Không gian'}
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

                  {groupItems.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                      {groupItems.map((item, idx) => {
                        const isPending = item.kind === 'pending';
                        const imgSrc = isPending ? item.previewUrl : item.url;
                        const isBeingDragged = dragState?.id === item.id;
                        const isItemDropTarget =
                          dragOverItemId === item.id &&
                          dragState !== null &&
                          dragState.id !== item.id;

                        return (
                          <div
                            key={item.id}
                            draggable
                            onClick={() => openGroupPreview(group, idx)}
                            title="Click để xem trước ảnh lớn, kéo để đổi vị trí trước/sau hoặc chuyển nhóm"
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', item.id);
                              setDragState({ group, id: item.id });
                            }}
                            onDragOver={(e) => {
                              if (!dragState || dragState.id === item.id) return;
                              e.preventDefault();
                              e.stopPropagation();
                              setDragOverItemId(item.id);
                              if (dragState.group !== group) {
                                setDragOverGroup(group);
                              }
                            }}
                            onDragLeave={() => {
                              setDragOverItemId((prev) =>
                                prev === item.id ? null : prev
                              );
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (dragState) {
                                if (dragState.group === group) {
                                  reorderImageInGroup(group, dragState.id, item.id);
                                } else {
                                  moveImageBetweenGroups(
                                    dragState.group,
                                    group,
                                    dragState.id,
                                    idx
                                  );
                                }
                              }
                              setDragState(null);
                              setDragOverGroup(null);
                              setDragOverItemId(null);
                            }}
                            onDragEnd={() => {
                              setDragState(null);
                              setDragOverGroup(null);
                              setDragOverItemId(null);
                            }}
                            className={`group relative aspect-[4/3] cursor-zoom-in overflow-hidden rounded-xl border bg-stone-100 transition active:cursor-grabbing dark:bg-stone-800 ${
                              isBeingDragged
                                ? 'opacity-40'
                                : isItemDropTarget
                                  ? 'border-amber-500 ring-2 ring-amber-500'
                                  : isPending
                                    ? 'border-amber-300 dark:border-amber-700'
                                    : 'border-stone-200 dark:border-stone-700'
                            }`}
                          >
                            <img
                              src={imgSrc}
                              alt={
                                isPending
                                  ? item.file.name
                                  : `Ảnh ${idx + 1}`
                              }
                              className="pointer-events-none h-full w-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              {isSpace && idx === 0 ? 'Ảnh bìa' : `#${idx + 1}`}
                            </span>
                            <span
                              className={`absolute bottom-1.5 left-1.5 rounded px-1.5 py-0.5 text-[10px] font-semibold text-white ${
                                isPending ? 'bg-amber-600/90' : 'bg-stone-900/80'
                              }`}
                            >
                              {isPending ? 'Chờ tải lên' : 'URL'}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveImageBetweenGroups(
                                  group,
                                  targetGroup,
                                  item.id
                                );
                              }}
                              title={`Chuyển sang ${isSpace ? 'Ảnh menu' : 'Ảnh không gian'}`}
                              className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-90 transition hover:bg-amber-600"
                            >
                              {moveLabel}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveGalleryItem(group, item.id);
                              }}
                              title={
                                isPending
                                  ? 'Xóa ảnh này'
                                  : 'Gỡ ảnh này (sẽ xóa trên Cloudinary khi bấm Lưu)'
                              }
                              className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white transition hover:bg-rose-600"
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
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

            {duplicateMatches.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div className="space-y-1.5">
                    <p className="font-semibold">
                      Cảnh báo: Địa điểm này có thể đã tồn tại trong hệ thống
                      (trùng tên và địa chỉ):
                    </p>
                    <ul className="space-y-1">
                      {duplicateMatches.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center gap-1.5">
                          <Link
                            to={`/places/${m.slug}`}
                            target="_blank"
                            className="font-semibold underline hover:text-amber-700 dark:hover:text-amber-100"
                          >
                            {m.name}
                          </Link>
                          <span>
                            — {m.address} ({m.district})
                            {m.matchedBranchName
                              ? ` · Cơ sở: ${m.matchedBranchName}`
                              : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Nếu đây là cơ sở mới của quán cũ, bạn nên mở quán cũ để
                      chỉnh sửa và bấm &quot;+ Thêm cơ sở&quot;. Nếu vẫn là quán
                      khác, bạn vẫn có thể bấm lưu bình thường.
                    </p>
                  </div>
                </div>
              </div>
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
                  onClick={() => resetPlaceForm()}
                  className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Hủy
                </button>
              )}
            </div>
          </form>

          {previewLightbox && previewLightbox.images.length > 0 && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
              onClick={() => setPreviewLightbox(null)}
            >
              <button
                type="button"
                onClick={() => setPreviewLightbox(null)}
                aria-label="Đóng xem trước ảnh"
                className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>

              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute top-4 left-4 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xs"
              >
                {previewLightbox.index + 1} / {previewLightbox.images.length} ·{' '}
                {previewLightbox.images[previewLightbox.index]?.label}
              </div>

              {previewLightbox.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index:
                                (prev.index - 1 + prev.images.length) %
                                prev.images.length,
                            }
                          : null
                      );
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
                      setPreviewLightbox((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index + 1) % prev.images.length,
                            }
                          : null
                      );
                    }}
                    aria-label="Ảnh tiếp theo"
                    className="absolute right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              )}

              <img
                src={previewLightbox.images[previewLightbox.index]?.src}
                alt={previewLightbox.images[previewLightbox.index]?.label || 'Preview'}
                onClick={(e) => e.stopPropagation()}
                className="h-[88vh] w-[90vw] rounded-xl object-contain"
              />
            </div>
          )}

          <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 dark:border-stone-800 dark:bg-stone-900">
            <Search className="h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={placeSearch}
              onChange={(e) => {
                setPlaceSearch(e.target.value);
                setPlacePage(1);
              }}
              placeholder="Tìm địa điểm theo tên, địa chỉ hoặc phường..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
            <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
              <h2 className="font-bold">
                Danh sách địa điểm ({placesData?.pagination.total ?? 0})
              </h2>
            </div>
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {loadingPlaces ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-4 px-6 py-4"
                  >
                    <div className="w-2/3 space-y-2">
                      <div className="h-4 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                      <div className="h-3 w-3/4 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                    </div>
                    <div className="flex gap-2">
                      <div className="h-8 w-8 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
                      <div className="h-8 w-8 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
                    </div>
                  </div>
                ))
              ) : placesData?.items.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-stone-500">
                  {placeSearch.trim()
                    ? 'Không tìm thấy địa điểm nào khớp từ khóa.'
                    : 'Chưa có địa điểm nào. Hãy thêm địa điểm đầu tiên ở form trên.'}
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
                        onClick={() => setConfirmDeletePlace(place)}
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
            {placesData && placesData.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-stone-200 px-6 py-3 text-xs dark:border-stone-800">
                <span className="text-stone-500">
                  Trang {placesData.pagination.page} /{' '}
                  {placesData.pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={placePage <= 1}
                    onClick={() => setPlacePage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-stone-200 px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    disabled={placePage >= placesData.pagination.totalPages}
                    onClick={() => setPlacePage((p) => p + 1)}
                    className="rounded-lg border border-stone-200 px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: BÀI ĐÓNG GÓP CHỜ DUYỆT */}
      {activeTab === 'pending' && (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <div className="border-b border-stone-200 px-6 py-4 dark:border-stone-800">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-bold">
                  <Clock className="h-4 w-4 text-amber-600" />
                  Địa điểm khách chưa đăng nhập gửi lên ({pendingPlaces.length})
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Kiểm tra thông tin rồi bấm Duyệt &amp; Đăng để hiển thị công khai,
                  hoặc chỉnh sửa / xóa nếu chưa phù hợp.
                </p>
              </div>
              {pendingPlaces.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 select-none hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200">
                    <input
                      type="checkbox"
                      checked={
                        pendingPlaces.length > 0 &&
                        selectedPendingIds.length === pendingPlaces.length
                      }
                      onChange={(e) =>
                        setSelectedPendingIds(
                          e.target.checked ? pendingPlaces.map((p) => p.id) : []
                        )
                      }
                      className="h-4 w-4 rounded accent-amber-600"
                    />
                    Chọn tất cả
                  </label>
                  {selectedPendingIds.length > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={bulkApproveMutation.isPending}
                        onClick={() =>
                          bulkApproveMutation.mutate(selectedPendingIds)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {bulkApproveMutation.isPending
                          ? 'Đang duyệt...'
                          : `Duyệt đã chọn (${selectedPendingIds.length})`}
                      </button>
                      <button
                        type="button"
                        disabled={bulkDeleteMutation.isPending}
                        onClick={() => setConfirmBulkDelete(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa đã chọn ({selectedPendingIds.length})
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {loadingPending ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="space-y-2 px-6 py-5">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                </div>
              ))
            ) : pendingPlaces.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-stone-500">
                Không có bài viết nào đang chờ duyệt.
              </p>
            ) : (
              pendingPlaces.map((place) => {
                const isSelected = selectedPendingIds.includes(place.id);
                const spaceThumbs = (place.images ?? []).slice(0, 3);
                const menuThumbs = (place.menuImages ?? []).slice(0, 3);

                return (
                <div
                  key={place.id}
                  className={`flex flex-col gap-4 px-6 py-5 transition md:flex-row md:items-start md:justify-between ${
                    isSelected ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''
                  }`}
                >
                  <div className="flex flex-1 gap-3.5">
                    <div className="pt-1">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) =>
                          setSelectedPendingIds((prev) =>
                            e.target.checked
                              ? Array.from(new Set([...prev, place.id]))
                              : prev.filter((id) => id !== place.id)
                          )
                        }
                        aria-label={`Chọn ${place.name}`}
                        className="h-4 w-4 cursor-pointer rounded accent-amber-600"
                      />
                    </div>
                    {place.images[0] ? (
                      <img
                        src={place.images[0]}
                        alt={place.name}
                        className="h-20 w-24 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div className="flex h-20 w-24 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xs text-stone-400 dark:bg-stone-800">
                        Chưa có ảnh
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          {CATEGORY_LABELS[place.category]}
                        </span>
                        <h3 className="text-base font-bold">{place.name}</h3>
                        {place.branches && place.branches.length > 1 && (
                          <span className="text-xs font-medium text-amber-600">
                            ({place.branches.length} cơ sở)
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        {place.district} · {place.address}
                      </p>
                      <p className="text-xs text-stone-500">
                        Giá:{' '}
                        {place.priceMin != null || place.priceMax != null
                          ? `${(place.priceMin ?? 0).toLocaleString('vi-VN')}đ - ${(place.priceMax ?? 0).toLocaleString('vi-VN')}đ`
                          : 'Chưa rõ'}{' '}
                        · Giờ mở:{' '}
                        {place.openingSlots ||
                          `${place.openTime || '?'} - ${place.closeTime || '?'}`}
                        {place.createdAt &&
                          ` · Gửi lúc ${new Date(place.createdAt).toLocaleString('vi-VN')}`}
                      </p>
                      <p className="line-clamp-3 text-sm text-stone-700 dark:text-stone-300">
                        {place.description}
                      </p>
                      {(spaceThumbs.length > 0 || menuThumbs.length > 0) && (
                        <div className="flex flex-wrap items-center gap-4 pt-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-stone-500">
                              Không gian ({place.images?.length ?? 0}):
                            </span>
                            {spaceThumbs.map((url, idx) => (
                              <a
                                key={`sp-${idx}`}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                title="Mở ảnh không gian"
                              >
                                <img
                                  src={url}
                                  alt={`${place.name} không gian ${idx + 1}`}
                                  loading="lazy"
                                  className="h-12 w-12 rounded-lg border border-stone-200 object-cover transition hover:opacity-80 dark:border-stone-700"
                                />
                              </a>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-stone-500">
                              Menu ({place.menuImages?.length ?? 0}):
                            </span>
                            {menuThumbs.length > 0 ? (
                              menuThumbs.map((url, idx) => (
                                <a
                                  key={`mn-${idx}`}
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Mở ảnh menu"
                                >
                                  <img
                                    src={url}
                                    alt={`${place.name} menu ${idx + 1}`}
                                    loading="lazy"
                                    className="h-12 w-12 rounded-lg border border-stone-200 object-cover transition hover:opacity-80 dark:border-stone-700"
                                  />
                                </a>
                              ))
                            ) : (
                              <span className="text-[11px] text-amber-600">
                                Chưa có
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      {place.tags && place.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {place.tags.map((t) => (
                            <span
                              key={t.id}
                              className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                            >
                              #{t.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={approvePlace.isPending}
                      onClick={() => approvePlace.mutate(place.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Duyệt &amp; Đăng
                    </button>
                    <Link
                      to={`/places/${place.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Xem
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        handleStartEdit(place);
                        setActiveTab('places');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:text-stone-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeletePlace(place)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>
                );
              })
            )}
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
                Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="space-y-2 px-6 py-4">
                    <div className="h-4 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                    <div className="h-3.5 w-4/5 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                    <div className="h-3 w-28 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                  </div>
                ))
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
                Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-4 px-6 py-4"
                  >
                    <div className="w-1/2 space-y-2">
                      <div className="h-4 w-1/2 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                      <div className="h-3 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                    </div>
                    <div className="h-8 w-24 animate-pulse rounded-lg bg-stone-200 dark:bg-stone-800" />
                  </div>
                ))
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

      {activeTab === 'reports' && (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-900">
          <div className="flex flex-col justify-between gap-3 border-b border-stone-200 px-6 py-4 sm:flex-row sm:items-center dark:border-stone-800">
            <div>
              <h2 className="flex items-center gap-2 font-bold">
                <Flag className="h-4 w-4 text-rose-500" />
                Báo lỗi thông tin quán ({reportItems.length})
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Kiểm tra phản ánh từ người dùng về quán đóng cửa, sai giờ, địa chỉ hoặc giá.
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1 text-xs font-semibold dark:border-stone-700 dark:bg-stone-800">
              {([
                { id: 'OPEN', label: 'Chưa xử lý' },
                { id: 'RESOLVED', label: 'Đã xử lý' },
                { id: 'ALL', label: 'Tất cả' },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setReportFilter(f.id)}
                  className={`rounded-lg px-3 py-1 transition ${
                    reportFilter === f.id
                      ? 'bg-amber-600 text-white'
                      : 'text-stone-600 hover:bg-stone-200/70 dark:text-stone-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {loadingReports ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="space-y-2 px-6 py-4">
                  <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-stone-200 dark:bg-stone-800" />
                </div>
              ))
            ) : reportItems.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-stone-500">
                Không có báo lỗi nào ở trạng thái này.
              </p>
            ) : (
              reportItems.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-col gap-3 px-6 py-4 md:flex-row md:items-start md:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          rep.status === 'OPEN'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {rep.status === 'OPEN' ? 'Chưa xử lý' : 'Đã xử lý'}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                        {REPORT_REASON_LABELS[rep.reason]}
                      </span>
                      <Link
                        to={`/places/${rep.place.slug}`}
                        target="_blank"
                        className="text-sm font-bold text-stone-900 hover:text-amber-600 dark:text-stone-100"
                      >
                        {rep.place.name}
                      </Link>
                    </div>
                    <p className="text-xs text-stone-500">
                      {rep.place.district} · {rep.place.address}
                    </p>
                    {rep.details && (
                      <p className="text-sm text-stone-700 dark:text-stone-300">
                        “{rep.details}”
                      </p>
                    )}
                    <p className="text-[11px] text-stone-400">
                      Gửi bởi {rep.user ? `${rep.user.name} (${rep.user.email})` : 'Khách'} ·{' '}
                      {new Date(rep.createdAt).toLocaleString('vi-VN')}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateReportStatus.mutate({
                          id: rep.id,
                          status: rep.status === 'OPEN' ? 'RESOLVED' : 'OPEN',
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        rep.status === 'OPEN'
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border border-stone-200 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {rep.status === 'OPEN' ? 'Đã xử lý' : 'Mở lại'}
                    </button>
                    <Link
                      to={`/places/${rep.place.slug}/edit`}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:text-stone-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Sửa quán
                    </Link>
                    <button
                      type="button"
                      onClick={() => deleteReport.mutate(rep.id)}
                      className="rounded-lg p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      title="Xóa báo lỗi"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {confirmBulkDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() =>
            !bulkDeleteMutation.isPending && setConfirmBulkDelete(false)
          }
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-800 dark:bg-stone-900"
          >
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Xác nhận xóa hàng loạt
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              Bạn có chắc chắn muốn xóa{' '}
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                {selectedPendingIds.length} địa điểm
              </span>{' '}
              đang chọn? Thao tác này không thể hoàn tác.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={bulkDeleteMutation.isPending}
                onClick={() => setConfirmBulkDelete(false)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={bulkDeleteMutation.isPending}
                onClick={() => bulkDeleteMutation.mutate(selectedPendingIds)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {bulkDeleteMutation.isPending
                  ? 'Đang xóa...'
                  : `Xóa ${selectedPendingIds.length} địa điểm`}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeletePlace && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => !deletePlace.isPending && setConfirmDeletePlace(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-800 dark:bg-stone-900"
          >
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
              Xác nhận xóa địa điểm
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              Bạn có chắc chắn muốn xóa{' '}
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                {confirmDeletePlace.name}
              </span>
              ? Toàn bộ cơ sở, đánh giá và ảnh trên Cloudinary của quán này sẽ bị xóa vĩnh viễn.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deletePlace.isPending}
                onClick={() => setConfirmDeletePlace(null)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deletePlace.isPending}
                onClick={() => deletePlace.mutate(confirmDeletePlace.id)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {deletePlace.isPending ? 'Đang xóa...' : 'Xóa địa điểm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
