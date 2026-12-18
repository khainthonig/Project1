export type Role = 'USER' | 'ADMIN';
export type Category = 'CAFE' | 'FOOD' | 'ENTERTAINMENT';
export type PlaceStatus = 'PENDING' | 'APPROVED';

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  role: Role;
  createdAt?: string;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

export interface Review {
  id: string;
  userId: string;
  placeId: string;
  rating: number;
  comment: string;
  images: string[];
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatarUrl?: string | null;
  };
}

export interface PlaceBranch {
  id: string;
  placeId: string;
  name: string;
  district: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string | null;
  openTime?: string | null;
  closeTime?: string | null;
  openingSlots?: string | null;
  sortOrder?: number;
  distanceKm?: number | null;
}

export interface Place {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: Category;
  district: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  priceMin?: number | null;
  priceMax?: number | null;
  openTime?: string | null;
  closeTime?: string | null;
  openingSlots?: string | null;
  phone?: string | null;
  images: string[];
  menuImages: string[];
  sourceUrl?: string | null;
  distanceKm?: number | null;
  avgRating: number;
  reviewCount: number;
  viewCount?: number;
  status?: PlaceStatus;
  createdById?: string | null;
  createdAt?: string;
  branches?: PlaceBranch[];
  tags: Tag[];
  reviews?: Review[];
  matchedVibe?: string;
}

export interface PlacesQueryParams {
  q?: string;
  category?: Category | '';
  district?: string;
  tag?: string;
  minPrice?: string;
  maxPrice?: string;
  lat?: number;
  lng?: number;
  radiusKm?: string;
  openNow?: boolean | '';
  forMap?: boolean;
  sort?: 'popular' | 'rating' | 'newest' | 'price_asc' | 'nearest' | 'views';
  page?: number;
  limit?: number;
}

export interface PlacesResponse {
  items: Place[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const CATEGORY_LABELS: Record<Category, string> = {
  CAFE: 'Cà phê',
  FOOD: 'Ăn uống',
  ENTERTAINMENT: 'Vui chơi',
};

export interface AdminUserItem {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  _count: {
    reviews: number;
    favorites: number;
  };
}

export interface AdminReviewItem {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  place: {
    id: string;
    name: string;
    slug: string;
  };
}

export { HANOI_WARDS } from '../data/hanoiWards';
