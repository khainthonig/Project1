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

export function isPlaceOpenNow(
  openTime?: string | null,
  closeTime?: string | null,
  openingSlots?: string | null,
  now: Date = new Date()
): boolean {
  const slots = extractTimeSlots(openTime, closeTime, openingSlots);
  if (slots.length === 0) return false;

  const currentMins = getHanoiMinutesNow(now);

  return slots.some(({ openMins, closeMins }) => {
    if (openMins === closeMins || (openMins === 0 && closeMins === 24 * 60)) {
      return true;
    }
    if (openMins < closeMins) {
      return currentMins >= openMins && currentMins < closeMins;
    }
    return currentMins >= openMins || currentMins < closeMins;
  });
}
