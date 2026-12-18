import { type ChangeEvent, type FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeftRight,
  Clock,
  ImagePlus,
  MapPin,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  placesApi,
  uploadApi,
  type DuplicatePlaceMatch,
} from '../services/api';
import {
  type Category,
  CATEGORY_LABELS,
  HANOI_WARDS,
} from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { ImageLightbox } from '../components/ImageLightbox';
import { toSlug } from '../utils/excelPlaces';

const SUGGESTED_HASHTAGS = [
  '24h',
  'Ấm cúng',
  'Yên tĩnh',
  'Vintage',
  'Minimalist',
  'View đẹp',
  'Sống ảo',
  'Làm việc',
  'Chill',
  'Hẹn hò',
  'Ngon bổ rẻ',
  'Đồ ăn vặt',
];

type ImageGroup = 'space' | 'menu';

interface PendingImageItem {
  id: string;
  file: File;
  previewUrl: string;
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

function createEmptyBranch(index: number): BranchDraft {
  return {
    localId: `br-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    name: index === 1 ? 'Cơ sở chính' : `Cơ sở ${index}`,
    district: HANOI_WARDS[0],
    address: '',
    latitude: '',
    longitude: '',
    phone: '',
    openTime: '08:00',
    closeTime: '22:00',
    openingSlots: '',
    coordInput: '',
  };
}

function is24HourBranch(branch: BranchDraft): boolean {
  return (
    branch.openTime === '00:00' &&
    (branch.closeTime === '23:59' || branch.closeTime === '24:00')
  );
}

export function SubmitPlacePage() {
  const { slug: editSlug } = useParams<{ slug?: string }>();
  const isEditMode = Boolean(editSlug);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isLoading: authLoading } = useAuth();
  const toast = useToast();

  const { data: editingPlace, isLoading: loadingPlace } = useQuery({
    queryKey: ['place', editSlug],
    queryFn: () => placesApi.getBySlug(editSlug!),
    enabled: isEditMode,
  });

  const [initializedEditId, setInitializedEditId] = useState<string | null>(
    null
  );
  const [name, setName] = useState('');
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
  const [savedUrls, setSavedUrls] = useState<Record<ImageGroup, string[]>>({
    space: [],
    menu: [],
  });
  const [pendingFiles, setPendingFiles] = useState<
    Record<ImageGroup, PendingImageItem[]>
  >({
    space: [],
    menu: [],
  });

  const [sourceUrl, setSourceUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<
    DuplicatePlaceMatch[]
  >([]);
  const [previewState, setPreviewState] = useState<{
    images: string[];
    index: number;
    label: string;
  } | null>(null);
  const [pendingSubmittedName, setPendingSubmittedName] = useState<
    string | null
  >(null);

  const safeBranchIndex =
    activeBranchIndex < branches.length ? activeBranchIndex : 0;
  const activeBranch = branches[safeBranchIndex] || branches[0];

  const branchAddressesKey = branches
    .map((b) => b.address.trim())
    .filter((a) => a.length >= 5)
    .join('|');

  useEffect(() => {
    if (!isEditMode || !editingPlace) return;
    if (initializedEditId === editingPlace.id) return;

    setInitializedEditId(editingPlace.id);
    setName(editingPlace.name);
    setCategory(editingPlace.category);
    setDescription(editingPlace.description);
    setPriceMin(
      editingPlace.priceMin != null ? String(editingPlace.priceMin) : ''
    );
    setPriceMax(
      editingPlace.priceMax != null ? String(editingPlace.priceMax) : ''
    );
    setTagNames(editingPlace.tags?.map((t) => t.name) || []);
    setSavedUrls({
      space: editingPlace.images || [],
      menu: editingPlace.menuImages || [],
    });
    setSourceUrl(editingPlace.sourceUrl || '');

    if (editingPlace.branches && editingPlace.branches.length > 0) {
      setBranches(
        editingPlace.branches.map((b, idx) => ({
          localId: b.id || `br-edit-${idx}`,
          name: b.name || (idx === 0 ? 'Cơ sở chính' : `Cơ sở ${idx + 1}`),
          district: b.district || HANOI_WARDS[0],
          address: b.address || '',
          latitude: b.latitude != null ? String(b.latitude) : '',
          longitude: b.longitude != null ? String(b.longitude) : '',
          phone: b.phone || '',
          openTime: b.openTime || '08:00',
          closeTime: b.closeTime || '22:00',
          openingSlots: b.openingSlots || '',
          coordInput: '',
        }))
      );
    } else {
      setBranches([
        {
          localId: 'br-edit-0',
          name: 'Cơ sở chính',
          district: editingPlace.district || HANOI_WARDS[0],
          address: editingPlace.address || '',
          latitude:
            editingPlace.latitude != null ? String(editingPlace.latitude) : '',
          longitude:
            editingPlace.longitude != null
              ? String(editingPlace.longitude)
              : '',
          phone: editingPlace.phone || '',
          openTime: editingPlace.openTime || '08:00',
          closeTime: editingPlace.closeTime || '22:00',
          openingSlots: editingPlace.openingSlots || '',
          coordInput: '',
        },
      ]);
    }
    setActiveBranchIndex(0);
  }, [isEditMode, editingPlace, initializedEditId]);

  useEffect(() => {
    const cleanName = name.trim();
    const addresses = branchAddressesKey
      ? branchAddressesKey.split('|')
      : [];

    if (cleanName.length < 2 || addresses.length === 0) {
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await placesApi.checkDuplicate({
          name: cleanName,
          addresses,
          excludePlaceId: editingPlace?.id,
        });
        if (!cancelled) {
          setDuplicateMatches(res.matches);
        }
      } catch {
        if (!cancelled) {
          setDuplicateMatches([]);
        }
      }
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [name, branchAddressesKey, editingPlace?.id]);

  const updateActiveBranch = (patch: Partial<BranchDraft>) => {
    setBranches((prev) =>
      prev.map((b, i) => (i === safeBranchIndex ? { ...b, ...patch } : b))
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
    setActiveBranchIndex((prev) => (prev >= index && prev > 0 ? prev - 1 : prev));
  };

  const addHashtag = (rawTag: string) => {
    const clean = rawTag.replace(/^#+/, '').trim();
    if (!clean) return;
    setTagNames((prev) => {
      if (prev.some((t) => t.toLowerCase() === clean.toLowerCase())) return prev;
      return [...prev, clean];
    });
  };

  const removeHashtag = (tagToRemove: string) => {
    setTagNames((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleToggle24Hours = (enabled: boolean) => {
    if (enabled) {
      updateActiveBranch({
        openTime: '00:00',
        closeTime: '23:59',
        openingSlots: '',
      });
      addHashtag('24h');
    } else {
      updateActiveBranch({
        openTime: '08:00',
        closeTime: '22:00',
      });
    }
  };

  const handleCoordPaste = (raw: string) => {
    updateActiveBranch({ coordInput: raw });
    const match = raw.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (match) {
      updateActiveBranch({
        coordInput: raw,
        latitude: match[1],
        longitude: match[2],
      });
      toast.success(`Đã lấy tọa độ: ${match[1]}, ${match[2]}`);
    }
  };

  const addFilesToPending = (
    group: ImageGroup,
    files: File[],
    sourceLabel: string
  ) => {
    if (files.length === 0) return;
    const nextItems: PendingImageItem[] = files.map((file, idx) => {
      const normalizedFile =
        file.name && file.name !== 'image.png'
          ? file
          : new File([file], `pasted-${Date.now()}-${idx}.png`, {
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
    toast.info(`Đã ${sourceLabel} ${files.length} ảnh vào mục ${groupLabel}.`);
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

  const handleRemoveImageUrl = (group: ImageGroup, urlToRemove: string) => {
    setSavedUrls((prev) => ({
      ...prev,
      [group]: prev[group].filter((item) => item !== urlToRemove),
    }));
  };

  const moveImageBetweenGroups = (
    fromGroup: ImageGroup,
    toGroup: ImageGroup,
    kind: 'saved' | 'pending',
    key: string
  ) => {
    if (fromGroup === toGroup) return;
    if (kind === 'saved') {
      setSavedUrls((prev) => {
        if (!prev[fromGroup].includes(key)) return prev;
        return {
          ...prev,
          [fromGroup]: prev[fromGroup].filter((u) => u !== key),
          [toGroup]: prev[toGroup].includes(key)
            ? prev[toGroup]
            : [...prev[toGroup], key],
        };
      });
    } else {
      setPendingFiles((prev) => {
        const target = prev[fromGroup].find((item) => item.id === key);
        if (!target) return prev;
        return {
          ...prev,
          [fromGroup]: prev[fromGroup].filter((item) => item.id !== key),
          [toGroup]: [...prev[toGroup], target],
        };
      });
    }
  };

  const createPlace = useMutation({
    mutationFn: (payload: Record<string, unknown>) => placesApi.create(payload),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['places'] });
      if (created.status === 'PENDING') {
        toast.success(
          'Đã gửi địa điểm! Bài viết đang chờ Admin duyệt trước khi hiển thị.'
        );
        setPendingSubmittedName(created.name);
        return;
      }
      toast.success('Góp địa điểm thành công! Cảm ơn bạn đã chia sẻ.');
      navigate(`/places/${created.slug}`);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Không thể gửi địa điểm.');
    },
  });

  const updatePlace = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Record<string, unknown>;
    }) => placesApi.update(id, payload),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['places'] });
      queryClient.invalidateQueries({ queryKey: ['place', editSlug] });
      toast.success('Cập nhật bài địa điểm thành công!');
      navigate(`/places/${updated.slug}`);
    },
    onError: (err: Error) => {
      toast.error(err.message || 'Không thể cập nhật địa điểm.');
    },
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error('Vui lòng nhập tên quán.');
      return;
    }

    const invalidBranch = branches.find((b) => !b.address.trim());
    if (invalidBranch) {
      toast.error(`Vui lòng nhập địa chỉ cho ${invalidBranch.name}.`);
      return;
    }

    if (description.trim().length < 5) {
      toast.error('Vui lòng nhập mô tả ngắn tối thiểu 5 ký tự.');
      return;
    }

    setUploading(true);
    try {
      const uploadGroup = async (items: PendingImageItem[]) => {
        const urls: string[] = [];
        for (const item of items) {
          const res = await uploadApi.uploadImage(item.file);
          urls.push(res.url);
        }
        return urls;
      };

      const [uploadedSpace, uploadedMenu] = await Promise.all([
        uploadGroup(pendingFiles.space),
        uploadGroup(pendingFiles.menu),
      ]);

      const finalSpaceUrls = [...savedUrls.space, ...uploadedSpace];
      const finalMenuUrls = [...savedUrls.menu, ...uploadedMenu];

      const normalizedBranches = branches.map((b) => ({
        name: b.name.trim() || 'Cơ sở chính',
        district: b.district,
        address: b.address.trim(),
        latitude: b.latitude ? Number(b.latitude) : null,
        longitude: b.longitude ? Number(b.longitude) : null,
        phone: b.phone.trim() || null,
        openTime: b.openTime.trim() || null,
        closeTime: b.closeTime.trim() || null,
        openingSlots: b.openingSlots.trim() || null,
      }));
      const primary = normalizedBranches[0];

      const payload = {
        name: name.trim(),
        ...(isEditMode
          ? {}
          : { slug: toSlug(name.trim()) || `place-${Date.now()}` }),
        category,
        district: primary.district,
        address: primary.address,
        latitude: primary.latitude,
        longitude: primary.longitude,
        phone: primary.phone,
        openTime: primary.openTime,
        closeTime: primary.closeTime,
        openingSlots: primary.openingSlots,
        branches: normalizedBranches,
        description: description.trim(),
        priceMin: priceMin ? Number(priceMin) : null,
        priceMax: priceMax ? Number(priceMax) : null,
        tagNames,
        images: finalSpaceUrls,
        menuImages: finalMenuUrls,
        sourceUrl: sourceUrl.trim() || null,
      };

      if (isEditMode && editingPlace) {
        await updatePlace.mutateAsync({ id: editingPlace.id, payload });
      } else {
        await createPlace.mutateAsync(payload);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Lỗi khi tải ảnh hoặc lưu địa điểm.'
      );
    } finally {
      setUploading(false);
    }
  };

  const renderImageSection = (
    group: ImageGroup,
    title: string,
    hint: string
  ) => {
    const otherGroup: ImageGroup = group === 'space' ? 'menu' : 'space';
    const otherLabel = group === 'space' ? 'Menu' : 'Không gian';
    const urls = savedUrls[group];
    const pending = pendingFiles[group];

    return (
      <div
        onPaste={(e) => handlePasteImages(group, e)}
        tabIndex={0}
        className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/60 p-4 outline-none focus-within:border-amber-500 dark:border-stone-800 dark:bg-stone-950/60"
      >
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-stone-800 dark:text-stone-100">
            <ImagePlus className="h-4 w-4 text-amber-600" />
            {title}
          </h3>
          <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
            {hint}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-amber-500 hover:text-amber-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
            <Upload className="h-3.5 w-3.5" />
            Chọn ảnh từ máy
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleFileChange(group, e)}
              className="hidden"
            />
          </label>
          <span className="text-[11px] text-stone-400">
            hoặc bấm vào khung này và dán (Ctrl+V)
          </span>
        </div>

        <div className="flex gap-2">
          <input
            type="url"
            value={urlInputs[group]}
            onChange={(e) =>
              setUrlInputs((prev) => ({ ...prev, [group]: e.target.value }))
            }
            placeholder="Hoặc dán link ảnh (https://...)"
            className="flex-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-900"
          />
          <button
            type="button"
            onClick={() => handleAddImageUrl(group)}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
          >
            Thêm link
          </button>
        </div>

        {(urls.length > 0 || pending.length > 0) && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {urls.map((url, idx) => (
              <div
                key={url}
                onClick={() =>
                  setPreviewState({
                    images: [...urls, ...pending.map((p) => p.previewUrl)],
                    index: idx,
                    label: title,
                  })
                }
                title="Bấm để xem ảnh lớn"
                className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-lg border border-stone-200 bg-white dark:border-stone-700"
              >
                <img
                  src={url}
                  alt={title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 top-1 flex justify-between px-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    title={`Chuyển sang ${otherLabel}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveImageBetweenGroups(group, otherGroup, 'saved', url);
                    }}
                    className="rounded bg-black/70 p-1 text-white hover:bg-amber-600"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Xóa ảnh"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveImageUrl(group, url);
                    }}
                    className="rounded bg-black/70 p-1 text-white hover:bg-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
            {pending.map((item, idx) => (
              <div
                key={item.id}
                onClick={() =>
                  setPreviewState({
                    images: [...urls, ...pending.map((p) => p.previewUrl)],
                    index: urls.length + idx,
                    label: title,
                  })
                }
                title="Bấm để xem ảnh lớn"
                className="group relative aspect-square cursor-zoom-in overflow-hidden rounded-lg border border-amber-300 bg-white dark:border-amber-700"
              >
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-1 left-1 rounded bg-amber-600/90 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                  Chờ tải
                </span>
                <div className="absolute inset-x-0 top-1 flex justify-between px-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
                  <button
                    type="button"
                    title={`Chuyển sang ${otherLabel}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      moveImageBetweenGroups(
                        group,
                        otherGroup,
                        'pending',
                        item.id
                      );
                    }}
                    className="rounded bg-black/70 p-1 text-white hover:bg-amber-600"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Gỡ ảnh"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemovePendingFile(group, item.id);
                    }}
                    className="rounded bg-black/70 p-1 text-white hover:bg-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (isEditMode && (loadingPlace || authLoading)) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-stone-500">
        Đang tải thông tin địa điểm...
      </div>
    );
  }

  if (isEditMode && !editingPlace) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-base font-semibold text-stone-700 dark:text-stone-300">
          Không tìm thấy địa điểm cần chỉnh sửa.
        </p>
        <Link
          to="/explore"
          className="mt-4 inline-block rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white"
        >
          Về trang Khám phá
        </Link>
      </div>
    );
  }

  const canEditPlace =
    !isEditMode ||
    (Boolean(user) &&
      (user!.role === 'ADMIN' ||
        Boolean(
          editingPlace?.createdById &&
            editingPlace.createdById === user!.id
        )));

  if (isEditMode && !canEditPlace) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center dark:border-amber-800 dark:bg-amber-950/30">
          <h1 className="text-lg font-bold text-amber-900 dark:text-amber-200">
            Bạn không có quyền chỉnh sửa bài này
          </h1>
          <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
            Chỉ tài khoản đã đăng bài hoặc Admin mới có thể chỉnh sửa. Các bài do
            khách chưa đăng nhập góp lên chỉ Admin mới được sửa.
          </p>
          <Link
            to={`/places/${editSlug}`}
            className="mt-4 inline-block rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            Quay lại trang quán
          </Link>
        </div>
      </div>
    );
  }

  const resetForAnother = () => {
    setPendingSubmittedName(null);
    setName('');
    setCategory('CAFE');
    setDescription('');
    setPriceMin('35000');
    setPriceMax('80000');
    setTagNames([]);
    setTagInput('');
    setBranches([createEmptyBranch(1)]);
    setActiveBranchIndex(0);
    setSavedUrls({ space: [], menu: [] });
    setPendingFiles({ space: [], menu: [] });
    setUrlInputs({ space: '', menu: '' });
    setSourceUrl('');
    setDuplicateMatches([]);
  };

  if (pendingSubmittedName) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-7 text-center shadow-sm dark:border-amber-800/70 dark:bg-amber-950/30">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-600 text-white">
            <Clock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-stone-900 dark:text-stone-100">
            Đã gửi địa điểm &ldquo;{pendingSubmittedName}&rdquo;!
          </h1>
          <p className="mt-2 text-sm text-stone-700 dark:text-stone-300">
            Cảm ơn bạn đã chia sẻ. Vì bạn đang gửi với tư cách khách chưa đăng
            nhập, bài viết sẽ được <strong>Admin kiểm tra và duyệt</strong>{' '}
            trước khi hiển thị công khai trên trang Khám phá.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/explore"
              className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
            >
              Về trang Khám phá
            </Link>
            <button
              type="button"
              onClick={resetForAnother}
              className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Góp thêm quán khác
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          {isEditMode
            ? 'Chỉnh sửa bài địa điểm của bạn'
            : !user
              ? 'Góp quán không cần đăng nhập · Bài viết sẽ hiển thị sau khi Admin duyệt'
              : 'Đóng góp cho cộng đồng · Đăng hiển thị ngay'}
        </div>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
          {isEditMode ? `Chỉnh sửa: ${editingPlace?.name}` : 'Góp địa điểm mới'}
        </h1>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          {isEditMode
            ? 'Cập nhật thông tin, giờ mở cửa, cơ sở hoặc hình ảnh cho bài địa điểm này.'
            : 'Chia sẻ quán ăn, cà phê hoặc điểm vui chơi yêu thích của bạn tại Hà Nội.'}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-7 dark:border-stone-800 dark:bg-stone-900"
      >
        {/* Tên quán & Loại hình */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Tên địa điểm <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Cà Phê Đinh"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Loại hình <span className="text-rose-500">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            >
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Giá tham khảo */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Giá thấp nhất (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={priceMin}
              onChange={(e) => setPriceMin(e.target.value)}
              placeholder="35000"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Giá cao nhất (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              value={priceMax}
              onChange={(e) => setPriceMax(e.target.value)}
              placeholder="80000"
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>
        </div>

        {/* Cơ sở & Địa chỉ */}
        <div className="space-y-4 rounded-xl border border-stone-200 bg-stone-50/70 p-4 dark:border-stone-800 dark:bg-stone-950/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-bold">
                <MapPin className="h-4 w-4 text-amber-600" />
                Địa chỉ & Cơ sở ({branches.length})
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Nếu quán có nhiều chi nhánh, bấm &quot;+ Thêm cơ sở&quot; để nhập thêm.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddBranch}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm cơ sở
            </button>
          </div>

          {branches.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {branches.map((br, idx) => (
                <div
                  key={br.localId}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                    idx === safeBranchIndex
                      ? 'border-amber-500 bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200'
                      : 'border-stone-200 bg-white text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveBranchIndex(idx)}
                  >
                    {br.name || `Cơ sở ${idx + 1}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveBranch(idx)}
                    className="ml-1 text-stone-400 hover:text-rose-600"
                    title="Xóa cơ sở này"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Tên cơ sở
              </label>
              <input
                type="text"
                value={activeBranch.name}
                onChange={(e) => updateActiveBranch({ name: e.target.value })}
                placeholder="Cơ sở chính"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Số điện thoại / Hotline
              </label>
              <input
                type="text"
                value={activeBranch.phone}
                onChange={(e) => updateActiveBranch({ phone: e.target.value })}
                placeholder="VD: 0912 345 678"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Phường / Xã (Hà Nội) <span className="text-rose-500">*</span>
              </label>
              <select
                value={activeBranch.district}
                onChange={(e) => updateActiveBranch({ district: e.target.value })}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-900"
              >
                {HANOI_WARDS.map((ward) => (
                  <option key={ward} value={ward}>
                    {ward}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Địa chỉ chi tiết <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={activeBranch.address}
                onChange={(e) => updateActiveBranch({ address: e.target.value })}
                placeholder="VD: 13 Đinh Tiên Hoàng"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
          </div>

          {/* Giờ mở cửa */}
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 dark:text-stone-300">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                Giờ mở cửa
              </span>
              <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 dark:border-stone-700 dark:bg-stone-950">
                <button
                  type="button"
                  onClick={() => handleToggle24Hours(true)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                    is24HourBranch(activeBranch)
                      ? 'bg-amber-600 text-white'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
                  }`}
                >
                  Mở 24h
                </button>
                <button
                  type="button"
                  onClick={() => handleToggle24Hours(false)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                    !is24HourBranch(activeBranch)
                      ? 'bg-amber-600 text-white'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-300'
                  }`}
                >
                  Tùy chỉnh
                </button>
              </div>
            </div>

            {!is24HourBranch(activeBranch) && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-stone-500">
                    Giờ mở
                  </label>
                  <input
                    type="time"
                    value={activeBranch.openTime}
                    onChange={(e) =>
                      updateActiveBranch({ openTime: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs outline-none dark:border-stone-700 dark:bg-stone-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-stone-500">
                    Giờ đóng
                  </label>
                  <input
                    type="time"
                    value={activeBranch.closeTime}
                    onChange={(e) =>
                      updateActiveBranch({ closeTime: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs outline-none dark:border-stone-700 dark:bg-stone-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-stone-500">
                    Nhiều khung giờ (nếu có)
                  </label>
                  <input
                    type="text"
                    value={activeBranch.openingSlots}
                    onChange={(e) =>
                      updateActiveBranch({ openingSlots: e.target.value })
                    }
                    placeholder="VD: 10:30-14:00, 17:30-22:00"
                    className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs outline-none dark:border-stone-700 dark:bg-stone-950"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Ghim trên bản đồ */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                Ghim vị trí trên bản đồ (tùy chọn)
              </span>
              <input
                type="text"
                value={activeBranch.coordInput}
                onChange={(e) => handleCoordPaste(e.target.value)}
                placeholder="Dán tọa độ Google Maps (VD: 21.0285, 105.8542)"
                className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs outline-none sm:w-72 dark:border-stone-700 dark:bg-stone-900"
              />
            </div>
            <LocationPickerMap
              latitude={
                activeBranch.latitude ? Number(activeBranch.latitude) : undefined
              }
              longitude={
                activeBranch.longitude ? Number(activeBranch.longitude) : undefined
              }
              onChange={(lat, lng) =>
                updateActiveBranch({
                  latitude: String(lat),
                  longitude: String(lng),
                })
              }
            />
          </div>
        </div>

        {/* Hashtag / Vibe */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
            Hashtag / Vibe quán
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addHashtag(tagInput);
                  setTagInput('');
                }
              }}
              placeholder="Nhập hashtag rồi Enter (VD: Chill, Sống ảo...)"
              className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
            />
            <button
              type="button"
              onClick={() => {
                addHashtag(tagInput);
                setTagInput('');
              }}
              className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              Thêm
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUGGESTED_HASHTAGS.map((tag) => {
              const selected = tagNames.some(
                (t) => t.toLowerCase() === tag.toLowerCase()
              );
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    selected ? removeHashtag(tag) : addHashtag(tag)
                  }
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    selected
                      ? 'bg-amber-600 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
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
                    onClick={() => removeHashtag(t)}
                    className="hover:text-rose-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Mô tả */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
            Mô tả / Cảm nhận về quán <span className="text-rose-500">*</span>
          </label>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Không gian ra sao, món nào ngon, gửi xe thế nào..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
          />
        </div>

        {/* Hình ảnh */}
        <div className="grid gap-4 md:grid-cols-2">
          {renderImageSection(
            'space',
            'Ảnh không gian quán',
            'Ảnh hiển thị chính trên thẻ quán và đầu trang chi tiết.'
          )}
          {renderImageSection(
            'menu',
            'Ảnh menu / món ăn',
            'Hiển thị ở mục Thực đơn bên dưới phần thông tin quán.'
          )}
        </div>

        {/* Link nguồn */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
            Link tham khảo (TikTok / Facebook / Google Maps — không bắt buộc)
          </label>
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
          />
        </div>

        {/* Cảnh báo trùng */}
        {duplicateMatches.length > 0 && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1">
                <p className="font-semibold">
                  Quán này có thể đã có trên hệ thống (trùng tên và địa chỉ):
                </p>
                <ul className="space-y-1">
                  {duplicateMatches.map((m) => (
                    <li key={m.id}>
                      <Link
                        to={`/places/${m.slug}`}
                        target="_blank"
                        className="font-semibold underline hover:text-amber-700"
                      >
                        {m.name}
                      </Link>{' '}
                      — {m.address} ({m.district})
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Bạn vẫn có thể bấm Góp địa điểm nếu đây là cơ sở hoặc quán khác.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to={isEditMode ? `/places/${editSlug}` : '/explore'}
            className="rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            Hủy
          </Link>
          <button
            type="submit"
            disabled={uploading || createPlace.isPending || updatePlace.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {uploading
              ? 'Đang tải ảnh...'
              : isEditMode
                ? updatePlace.isPending
                  ? 'Đang lưu...'
                  : 'Lưu thay đổi'
                : createPlace.isPending
                  ? 'Đang gửi...'
                  : 'Góp địa điểm'}
          </button>
        </div>
      </form>

      {previewState && (
        <ImageLightbox
          images={previewState.images}
          currentIndex={previewState.index}
          altPrefix={previewState.label}
          onClose={() => setPreviewState(null)}
          onChangeIndex={(nextIdx) =>
            setPreviewState((prev) =>
              prev ? { ...prev, index: nextIdx } : null
            )
          }
        />
      )}
    </div>
  );
}
