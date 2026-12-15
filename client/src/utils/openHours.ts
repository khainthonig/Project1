export type OpenStatusKind = 'open' | 'closing_soon' | 'closed';

export interface OpenStatusInfo {
  kind: OpenStatusKind;
  label: string;
  badgeClass: string;
}

function parseTimeToMinutes(value?: string | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 24 ||
    minutes < 0 ||
    minutes > 59 ||
    (hours === 24 && minutes > 0)
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

function getHanoiMinutesNow(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const hourPart = parts.find((p) => p.type === 'hour')?.value ?? '0';
  const minutePart = parts.find((p) => p.type === 'minute')?.value ?? '0';
  const hour = Number(hourPart) % 24;
  const minute = Number(minutePart);
  return hour * 60 + minute;
}

export function extractTimeSlots(
  openTime?: string | null,
  closeTime?: string | null,
  openingSlots?: string | null
): Array<{ openMins: number; closeMins: number }> {
  const slots: Array<{ openMins: number; closeMins: number }> = [];

  if (openingSlots && openingSlots.trim()) {
    const matches = openingSlots.matchAll(
      /(\d{1,2}:\d{2})\s*[-–~]\s*(\d{1,2}:\d{2})/g
    );
    for (const m of matches) {
      const openMins = parseTimeToMinutes(m[1]);
      const closeMins = parseTimeToMinutes(m[2]);
      if (openMins !== null && closeMins !== null) {
        slots.push({ openMins, closeMins });
      }
    }
  }

  if (slots.length === 0) {
    const openMins = parseTimeToMinutes(openTime);
    const closeMins = parseTimeToMinutes(closeTime);
    if (openMins !== null && closeMins !== null) {
      slots.push({ openMins, closeMins });
    }
  }

  return slots;
}

export function formatOpeningHoursDisplay(
  openTime?: string | null,
  closeTime?: string | null,
  openingSlots?: string | null
): string | null {
  if (openingSlots && openingSlots.trim()) {
    const matches = [...openingSlots.matchAll(/(\d{1,2}:\d{2})\s*[-–~]\s*(\d{1,2}:\d{2})/g)];
    if (matches.length > 0) {
      return matches.map((m) => `${m[1]} - ${m[2]}`).join(' · ');
    }
    return openingSlots.trim();
  }
  const openMins = parseTimeToMinutes(openTime);
  const closeMins = parseTimeToMinutes(closeTime);
  if (
    openMins !== null &&
    closeMins !== null &&
    (openMins === closeMins || (openMins === 0 && closeMins === 24 * 60))
  ) {
    return 'Mở 24h';
  }
  if (openTime || closeTime) {
    return `${openTime || '?'} - ${closeTime || '?'}`;
  }
  return null;
}

export function getPlaceOpenStatus(
  openTime?: string | null,
  closeTime?: string | null,
  openingSlots?: string | null,
  now: Date = new Date()
): OpenStatusInfo | null {
  const slots = extractTimeSlots(openTime, closeTime, openingSlots);
  if (slots.length === 0) return null;

  const currentMins = getHanoiMinutesNow(now);

  for (const { openMins, closeMins } of slots) {
    if (openMins === closeMins || (openMins === 0 && closeMins === 24 * 60)) {
      return {
        kind: 'open',
        label: 'Mở 24/7',
        badgeClass:
          'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    }
  }

  let isOpen = false;
  let minUntilClose = Infinity;

  for (const { openMins, closeMins } of slots) {
    const slotOpen =
      openMins < closeMins
        ? currentMins >= openMins && currentMins < closeMins
        : currentMins >= openMins || currentMins < closeMins;

    if (slotOpen) {
      isOpen = true;
      const untilClose =
        openMins < closeMins
          ? closeMins - currentMins
          : currentMins >= openMins
            ? 24 * 60 - currentMins + closeMins
            : closeMins - currentMins;
      if (untilClose < minUntilClose) {
        minUntilClose = untilClose;
      }
    }
  }

  if (!isOpen) {
    return {
      kind: 'closed',
      label: 'Đã đóng cửa',
      badgeClass:
        'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400',
    };
  }

  if (minUntilClose <= 30) {
    return {
      kind: 'closing_soon',
      label: 'Sắp đóng cửa',
      badgeClass:
        'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    };
  }

  return {
    kind: 'open',
    label: 'Đang mở cửa',
    badgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  };
}

export function getPlaceBestOpenStatus(
  place: {
    openTime?: string | null;
    closeTime?: string | null;
    openingSlots?: string | null;
    branches?: Array<{
      openTime?: string | null;
      closeTime?: string | null;
      openingSlots?: string | null;
    }>;
  },
  now: Date = new Date()
): OpenStatusInfo | null {
  if (place.branches && place.branches.length > 0) {
    const statuses = place.branches
      .map((b) => getPlaceOpenStatus(b.openTime, b.closeTime, b.openingSlots, now))
      .filter((s): s is OpenStatusInfo => s !== null);

    if (statuses.length > 0) {
      return (
        statuses.find((s) => s.kind === 'open') ||
        statuses.find((s) => s.kind === 'closing_soon') ||
        statuses[0]
      );
    }
  }

  return getPlaceOpenStatus(
    place.openTime,
    place.closeTime,
    place.openingSlots,
    now
  );
}
