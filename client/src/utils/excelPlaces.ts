import * as XLSX from 'xlsx';
import type { Category } from '../types';

export interface ParsedExcelBranch {
  name: string;
  district: string;
  address: string;
  latitude?: number;
  longitude?: number;
  phone?: string;
  openTime?: string;
  closeTime?: string;
  openingSlots?: string;
}

export interface ParsedExcelPlace {
  key: string;
  name: string;
  slug: string;
  category: Category;
  description: string;
  priceMin: number;
  priceMax: number;
  images: string[];
  menuImages: string[];
  sourceUrl?: string;
  branches: ParsedExcelBranch[];
  errors: string[];
}

export function toSlug(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

function normalizeHeaderKey(key: string): string {
  return key
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function getField(
  normalizedRow: Record<string, string>,
  aliases: string[]
): string {
  for (const alias of aliases) {
    const val = normalizedRow[alias];
    if (val !== undefined && val !== '') return val;
  }
  return '';
}

function parseCategory(raw: string): Category {
  const norm = normalizeHeaderKey(raw);
  if (norm === 'cafe' || norm === 'caphe' || norm === 'coffee') return 'CAFE';
  if (
    norm === 'entertainment' ||
    norm === 'vuichoi' ||
    norm === 'giaitri'
  ) {
    return 'ENTERTAINMENT';
  }
  if (norm === 'food' || norm === 'anuong' || norm === 'doan') return 'FOOD';
  return 'FOOD';
}

function parseNumberField(raw: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/,/g, '.').trim();
  const num = Number(cleaned);
  return Number.isNaN(num) ? undefined : num;
}

function parsePriceField(raw: string, fallback: number): number {
  if (!raw) return fallback;
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return fallback;
  const num = Number(digits);
  return Number.isNaN(num) ? fallback : num;
}

function parseUrlList(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n,;]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u));
}

export async function parsePlacesExcelFile(
  file: File
): Promise<ParsedExcelPlace[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel không có sheet nào.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  if (rawRows.length === 0) {
    throw new Error('File Excel không có dữ liệu.');
  }

  const grouped = new Map<string, ParsedExcelPlace>();

  rawRows.forEach((rawRow, idx) => {
    const normRow: Record<string, string> = {};
    Object.entries(rawRow).forEach(([k, v]) => {
      normRow[normalizeHeaderKey(k)] = String(v ?? '').trim();
    });

    const name = getField(normRow, [
      'name',
      'tenquan',
      'tendiadiem',
      'ten',
    ]);
    const rawSlug = getField(normRow, ['slug', 'slugurl']);
    const slug = rawSlug ? toSlug(rawSlug) : toSlug(name);

    // Bỏ qua dòng hoàn toàn trống
    const address = getField(normRow, [
      'address',
      'diachi',
      'diachichitiet',
    ]);
    if (!name && !address) return;

    const categoryRaw = getField(normRow, ['category', 'loaihinh', 'loai']);
    const category = parseCategory(categoryRaw);
    const branchName =
      getField(normRow, ['branchname', 'tencoso', 'coso', 'chinhanh']) ||
      'Cơ sở chính';
    const district = getField(normRow, [
      'district',
      'phuongxa',
      'phuong',
      'quan',
    ]);
    const latitude = parseNumberField(
      getField(normRow, ['latitude', 'lat', 'vido'])
    );
    const longitude = parseNumberField(
      getField(normRow, ['longitude', 'lng', 'kinhdo'])
    );
    const phone = getField(normRow, ['phone', 'hotline', 'sodienthoai', 'sdt']);
    const openTime =
      getField(normRow, ['opentime', 'giomocua', 'mocua']) || '07:30';
    const closeTime =
      getField(normRow, ['closetime', 'giodongcua', 'dongcua']) || '22:30';
    const openingSlots = getField(normRow, [
      'openingslots',
      'khunggio',
      'nhieukhunggio',
    ]);
    const priceMin = parsePriceField(
      getField(normRow, ['pricemin', 'giathapnhat', 'giamin']),
      35000
    );
    const priceMax = parsePriceField(
      getField(normRow, ['pricemax', 'giacaonhat', 'giamax']),
      80000
    );
    const description = getField(normRow, ['description', 'mota']);
    const images = parseUrlList(
      getField(normRow, ['images', 'anhkhonggian', 'hinhanh'])
    );
    const menuImages = parseUrlList(
      getField(normRow, ['menuimages', 'anhmenu', 'menu'])
    );
    const sourceUrl = getField(normRow, ['sourceurl', 'nguon', 'linknguon']);

    const branch: ParsedExcelBranch = {
      name: branchName,
      district,
      address,
      latitude,
      longitude,
      phone: phone || undefined,
      openTime,
      closeTime,
      openingSlots: openingSlots || undefined,
    };

    const groupKey = slug || `row-${idx}`;
    const existing = grouped.get(groupKey);
    if (existing) {
      existing.branches.push(branch);
      if (images.length > 0) {
        existing.images = Array.from(new Set([...existing.images, ...images]));
      }
      if (menuImages.length > 0) {
        existing.menuImages = Array.from(
          new Set([...existing.menuImages, ...menuImages])
        );
      }
      return;
    }

    const errors: string[] = [];
    if (!name || name.length < 2) errors.push('Thiếu tên quán (≥ 2 ký tự)');
    if (!slug || slug.length < 2) errors.push('Slug không hợp lệ');
    if (!district || district.length < 2) errors.push('Thiếu Phường/Xã');
    if (!address || address.length < 5) errors.push('Thiếu Địa chỉ (≥ 5 ký tự)');
    if (!description || description.length < 10) {
      errors.push('Mô tả cần ít nhất 10 ký tự');
    }

    grouped.set(groupKey, {
      key: groupKey,
      name,
      slug,
      category,
      description,
      priceMin,
      priceMax,
      images,
      menuImages,
      sourceUrl: sourceUrl || undefined,
      branches: [branch],
      errors,
    });
  });

  // Kiểm tra lỗi cho các cơ sở phụ sau khi gộp
  return Array.from(grouped.values()).map((item) => {
    const branchErrors: string[] = [...item.errors];
    item.branches.forEach((b, idx) => {
      if (!b.district || b.district.length < 2) {
        branchErrors.push(`Cơ sở ${idx + 1}: thiếu Phường/Xã`);
      }
      if (!b.address || b.address.length < 5) {
        branchErrors.push(`Cơ sở ${idx + 1}: thiếu Địa chỉ`);
      }
    });
    return {
      ...item,
      errors: Array.from(new Set(branchErrors)),
    };
  });
}

export function downloadExcelTemplate() {
  const sampleRows = [
    {
      name: 'Chả cá Thắng',
      slug: 'cha-ca-thang',
      category: 'FOOD',
      branchName: 'Cơ sở chính',
      district: 'Phường Cửa Nam',
      address: '15B Ngô Văn Sở, Cửa Nam, Hà Nội',
      latitude: '',
      longitude: '',
      phone: '',
      priceMin: 150000,
      priceMax: 250000,
      openTime: '10:00',
      closeTime: '14:00',
      openingSlots: '10:00-14:00, 17:00-22:00',
      description:
        'Chả cá lăng truyền thống Hà Nội, cá thơm mềm ăn kèm bún, rau thơm và mắm tôm.',
      images: '',
      menuImages: '',
      sourceUrl: '',
    },
    {
      name: 'Quán Mẫu Nhiều Cơ Sở',
      slug: 'quan-mau-nhieu-co-so',
      category: 'CAFE',
      branchName: 'Cơ sở 1 - Hoàn Kiếm',
      district: 'Phường Hoàn Kiếm',
      address: '15 Hàng Tre, Hoàn Kiếm, Hà Nội',
      latitude: 21.0315,
      longitude: 105.8552,
      phone: '0912345678',
      priceMin: 35000,
      priceMax: 65000,
      openTime: '07:30',
      closeTime: '22:30',
      openingSlots: '',
      description:
        'Ví dụ dòng có nhiều cơ sở: chỉ cần giữ giống cột name/slug, khác branchName và địa chỉ.',
      images: '',
      menuImages: '',
      sourceUrl: '',
    },
    {
      name: 'Quán Mẫu Nhiều Cơ Sở',
      slug: 'quan-mau-nhieu-co-so',
      category: 'CAFE',
      branchName: 'Cơ sở 2 - Giảng Võ',
      district: 'Phường Giảng Võ',
      address: '50 Đào Tấn, Giảng Võ, Hà Nội',
      latitude: '',
      longitude: '',
      phone: '0987654321',
      priceMin: 35000,
      priceMax: 65000,
      openTime: '08:00',
      closeTime: '23:00',
      openingSlots: '',
      description:
        'Ví dụ dòng cơ sở 2 của cùng 1 quán.',
      images: '',
      menuImages: '',
      sourceUrl: '',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'DiaDiem');
  XLSX.writeFile(workbook, 'mau-import-dia-diem.xlsx');
}
