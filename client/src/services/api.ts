import type {
  AdminReportItem,
  AdminReviewItem,
  AdminUserItem,
  ComboResponse,
  Place,
  PlacesQueryParams,
  PlacesResponse,
  ReportReason,
  ReportStatus,
  Review,
  Role,
  Tag,
  User,
} from '../types';

const API_BASE =
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const TOKEN_KEY = 'hanoi_vibes_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Đã có lỗi xảy ra khi kết nối máy chủ.');
  }
  return data as T;
}

export const authApi = {
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<{ user: User }>('/auth/me'),
  updateMe: (payload: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }) =>
    request<{ user: User; message: string }>('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const placesApi = {
  list: (params: PlacesQueryParams = {}) => {
    const search = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== '') {
        search.set(key, String(val));
      }
    });
    const qs = search.toString();
    return request<PlacesResponse>(`/places${qs ? `?${qs}` : ''}`);
  },
  getFilters: () =>
    request<{ tags: Tag[]; districts: string[] }>('/places/meta/filters'),
  smartSearch: (query: string) =>
    request<{
      filters: {
        q?: string | null;
        category?: 'CAFE' | 'FOOD' | 'ENTERTAINMENT' | null;
        district?: string | null;
        maxPrice?: number | null;
        tag?: string | null;
        sort?: 'popular' | 'rating' | 'newest' | 'price_asc' | 'nearest' | null;
      };
      summary: string;
      engine: 'gemini' | 'rule-based';
    }>('/places/smart-search', {
      method: 'POST',
      body: JSON.stringify({ query }),
    }),
  getBySlug: (slug: string) => request<Place>(`/places/${slug}`),
  myPlaces: () => request<{ items: Place[] }>('/places/my'),
  combo: (params: { district?: string; maxPrice?: string } = {}) => {
    const search = new URLSearchParams();
    if (params.district) search.set('district', params.district);
    if (params.maxPrice) search.set('maxPrice', params.maxPrice);
    const qs = search.toString();
    return request<ComboResponse>(`/places/combo${qs ? `?${qs}` : ''}`);
  },
  report: (
    placeId: string,
    payload: { reason: ReportReason; details?: string }
  ) =>
    request<{ message: string }>(`/places/${placeId}/report`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getSimilar: (slug: string) =>
    request<{ items: Place[] }>(`/places/${slug}/similar`),
  create: (payload: Record<string, unknown>) =>
    request<Place>('/places', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Record<string, unknown>) =>
    request<Place>(`/places/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  approve: (id: string) =>
    request<Place>(`/places/${id}/approve`, {
      method: 'PATCH',
    }),
  remove: (id: string) =>
    request<{ message: string }>(`/places/${id}`, {
      method: 'DELETE',
    }),
  checkDuplicate: (payload: {
    name: string;
    addresses: string[];
    excludePlaceId?: string;
  }) =>
    request<{ matches: DuplicatePlaceMatch[] }>('/places/check-duplicate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  checkDuplicateBatch: (items: Array<{ name: string; addresses: string[] }>) =>
    request<{ results: Array<{ matches: DuplicatePlaceMatch[] }> }>(
      '/places/check-duplicate',
      {
        method: 'POST',
        body: JSON.stringify({ items }),
      }
    ),
};

export interface DuplicatePlaceMatch {
  id: string;
  name: string;
  slug: string;
  address: string;
  district: string;
  matchedBranchName?: string;
}

export const reviewsApi = {
  create: (
    placeId: string,
    payload: { rating: number; comment: string; images?: string[] }
  ) =>
    request<{ review: Review }>(`/places/${placeId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    request<{ message: string }>(`/reviews/${id}`, {
      method: 'DELETE',
    }),
};

export const favoritesApi = {
  list: () => request<{ items: Place[] }>('/favorites'),
  toggle: (placeId: string) =>
    request<{ favorited: boolean; message: string }>(
      `/favorites/${placeId}`,
      { method: 'POST' }
    ),
};

async function compressImageIfNeeded(file: File): Promise<File> {
  if (file.size <= 3.5 * 1024 * 1024 || !file.type.startsWith('image/')) {
    return file;
  }

  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Không đọc được ảnh'));
      reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không tải được ảnh'));
      el.src = dataUrl;
    });

    const maxDim = 2048;
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      const ratio = Math.min(maxDim / width, maxDim / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.85)
    );
    if (!blob || blob.size >= file.size) return file;

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export const uploadApi = {
  uploadImage: async (file: File) => {
    const readyFile = await compressImageIfNeeded(file);
    const formData = new FormData();
    formData.append('image', readyFile);
    return request<{ url: string }>('/upload', {
      method: 'POST',
      body: formData,
    });
  },
  deleteImage: (url: string) =>
    request<{ deleted: boolean; message: string }>('/upload', {
      method: 'DELETE',
      body: JSON.stringify({ url }),
    }),
};

export const adminApi = {
  getUsers: (q = '') =>
    request<{ items: AdminUserItem[] }>(
      `/admin/users${q ? `?q=${encodeURIComponent(q)}` : ''}`
    ),
  updateUserRole: (id: string, role: Role) =>
    request<{ user: User }>(`/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  deleteUser: (id: string) =>
    request<{ message: string }>(`/admin/users/${id}`, {
      method: 'DELETE',
    }),
  getReviews: (q = '') =>
    request<{ items: AdminReviewItem[] }>(
      `/admin/reviews${q ? `?q=${encodeURIComponent(q)}` : ''}`
    ),
  listPendingPlaces: () =>
    request<{ items: Place[] }>('/admin/pending-places'),
  getReports: (status: 'OPEN' | 'RESOLVED' | 'ALL' = 'ALL') =>
    request<{ items: AdminReportItem[]; openCount: number }>(
      `/admin/reports?status=${status}`
    ),
  updateReportStatus: (id: string, status: ReportStatus) =>
    request<{ report: AdminReportItem }>(`/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  deleteReport: (id: string) =>
    request<{ message: string }>(`/admin/reports/${id}`, {
      method: 'DELETE',
    }),
  bulkApprovePlaces: (ids: string[]) =>
    request<{ count: number; message: string }>('/admin/places/bulk-approve', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  bulkDeletePlaces: (ids: string[]) =>
    request<{ count: number; message: string }>('/admin/places/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),
  parseCaption: (caption: string) =>
    request<{
      parsed: {
        name: string;
        slug: string;
        category: 'CAFE' | 'FOOD' | 'ENTERTAINMENT';
        district: string;
        address: string;
        priceMin: number;
        priceMax: number;
        openTime: string;
        closeTime: string;
        openingSlots?: string;
        phone?: string;
        description: string;
        sourceUrl: string;
        branches?: Array<{
          name: string;
          district: string;
          address: string;
          phone?: string;
          openTime?: string;
          closeTime?: string;
          openingSlots?: string;
        }>;
      };
      engine: 'gemini' | 'rule-based';
    }>('/admin/parse-caption', {
      method: 'POST',
      body: JSON.stringify({ caption }),
    }),
  resolveMapLink: (url: string) =>
    request<{
      latitude: number;
      longitude: number;
      resolvedUrl: string;
      name?: string;
      slug?: string;
      category?: 'CAFE' | 'FOOD' | 'ENTERTAINMENT';
      address?: string;
      districtHint?: string;
    }>('/admin/resolve-map-link', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
};

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export type SeasonTheme = 'noel' | 'tet' | 'none';

export const settingsApi = {
  getTheme: () => request<{ season: SeasonTheme }>('/settings/theme'),
  updateTheme: (season: SeasonTheme) =>
    request<{ season: SeasonTheme; message: string }>('/settings/theme', {
      method: 'PUT',
      body: JSON.stringify({ season }),
    }),
};

export const chatApi = {
  send: (payload: {
    message: string;
    history?: ChatHistoryItem[];
    userLat?: number;
    userLng?: number;
  }) =>
    request<{
      reply: string;
      places: Place[];
      engine: 'gemini' | 'rule-based';
    }>('/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
