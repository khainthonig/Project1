import type {
  AdminReviewItem,
  AdminUserItem,
  Place,
  PlacesQueryParams,
  PlacesResponse,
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
  remove: (id: string) =>
    request<{ message: string }>(`/places/${id}`, {
      method: 'DELETE',
    }),
};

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

export const uploadApi = {
  uploadImage: (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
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
        description: string;
        sourceUrl: string;
      };
      engine: 'gemini' | 'rule-based';
    }>('/admin/parse-caption', {
      method: 'POST',
      body: JSON.stringify({ caption }),
    }),
  resolveMapLink: (url: string) =>
    request<{ latitude: number; longitude: number; resolvedUrl: string }>(
      '/admin/resolve-map-link',
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      }
    ),
};

export interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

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
