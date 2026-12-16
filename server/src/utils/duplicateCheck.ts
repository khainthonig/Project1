export interface ExistingPlaceForCheck {
  id: string;
  name: string;
  slug: string;
  address: string;
  district: string;
  branches: Array<{
    name: string;
    address: string;
    district: string;
  }>;
}

export interface DuplicateMatch {
  id: string;
  name: string;
  slug: string;
  address: string;
  district: string;
  matchedBranchName?: string;
}

export function normalizeVietnameseText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9/\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ADDRESS_STOP_WORDS = new Set([
  'so',
  'nha',
  'pho',
  'duong',
  'ngo',
  'ngach',
  'hem',
  'phuong',
  'xa',
  'thi',
  'tran',
  'quan',
  'huyen',
  'tp',
  'thanh',
  'p',
  'd',
  'q',
  'ha',
  'noi',
  'viet',
  'nam',
  'vn',
  '100000',
]);

function extractLeadingNumber(address: string): string | null {
  const norm = normalizeVietnameseText(address).replace(/^so\s+/, '');
  const match = norm.match(/^(\d+[a-z]?(?:\/\d+[a-z]?)*)\b/);
  return match ? match[1] : null;
}

function normalizeAddressCore(address: string): string {
  const norm = normalizeVietnameseText(address);
  if (!norm) return '';
  const tokens = norm
    .split(' ')
    .filter((token) => token.length > 0 && !ADDRESS_STOP_WORDS.has(token));
  return tokens.join(' ');
}

export function isSameOrSimilarName(nameA: string, nameB: string): boolean {
  const normA = normalizeVietnameseText(nameA);
  const normB = normalizeVietnameseText(nameB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const minLen = Math.min(normA.length, normB.length);
  if (minLen >= 4 && (normA.includes(normB) || normB.includes(normA))) {
    return true;
  }

  const tokensA = normA.split(' ').filter((t) => t.length >= 2);
  const tokensB = normB.split(' ').filter((t) => t.length >= 2);
  const minTokens = Math.min(tokensA.length, tokensB.length);
  if (minTokens >= 2) {
    const setB = new Set(tokensB);
    const common = tokensA.filter((t) => setB.has(t)).length;
    if (common / minTokens >= 0.75) {
      return true;
    }
  }

  return false;
}

export function isSameOrSimilarAddress(addrA: string, addrB: string): boolean {
  const coreA = normalizeAddressCore(addrA);
  const coreB = normalizeAddressCore(addrB);
  if (!coreA || !coreB) return false;

  const numA = extractLeadingNumber(addrA);
  const numB = extractLeadingNumber(addrB);
  if (numA && numB && numA !== numB) {
    return false;
  }

  if (coreA === coreB) return true;

  const minLen = Math.min(coreA.length, coreB.length);
  if (minLen >= 6 && (coreA.includes(coreB) || coreB.includes(coreA))) {
    return true;
  }

  const tokensA = coreA.split(' ').filter((t) => t.length >= 2);
  const tokensB = coreB.split(' ').filter((t) => t.length >= 2);
  const minTokens = Math.min(tokensA.length, tokensB.length);
  if (minTokens >= 2) {
    const setB = new Set(tokensB);
    const common = tokensA.filter((t) => setB.has(t)).length;
    if (common / minTokens >= 0.8) {
      return true;
    }
  }

  return false;
}

export function findDuplicateMatches(
  name: string,
  addresses: string[],
  existingPlaces: ExistingPlaceForCheck[],
  excludePlaceId?: string
): DuplicateMatch[] {
  const cleanName = name.trim();
  const cleanAddresses = addresses.map((a) => a.trim()).filter(Boolean);
  if (!cleanName || cleanAddresses.length === 0) return [];

  const matches: DuplicateMatch[] = [];
  const seenIds = new Set<string>();

  for (const place of existingPlaces) {
    if (excludePlaceId && place.id === excludePlaceId) continue;
    if (!isSameOrSimilarName(cleanName, place.name)) continue;

    // Check main place address
    const matchedMain = cleanAddresses.some((addr) =>
      isSameOrSimilarAddress(addr, place.address)
    );
    if (matchedMain && !seenIds.has(place.id)) {
      seenIds.add(place.id);
      matches.push({
        id: place.id,
        name: place.name,
        slug: place.slug,
        address: place.address,
        district: place.district,
      });
      continue;
    }

    // Check branches
    for (const branch of place.branches) {
      const matchedBranch = cleanAddresses.some((addr) =>
        isSameOrSimilarAddress(addr, branch.address)
      );
      if (matchedBranch && !seenIds.has(place.id)) {
        seenIds.add(place.id);
        matches.push({
          id: place.id,
          name: place.name,
          slug: place.slug,
          address: branch.address,
          district: branch.district,
          matchedBranchName: branch.name,
        });
        break;
      }
    }
  }

  return matches;
}
