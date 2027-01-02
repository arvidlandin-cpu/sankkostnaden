const DAY = 86_400_000;

function dayNumber(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(value + 'T00:00:00.000Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return null;
  return ms / DAY;
}

const iso = (day: number) => new Date(day * DAY).toISOString().split('T')[0];

export function travelCoverDates(start: string, home: string, coverDays: 45 | 60 | null) {
  if (!start || !home) return { status: 'incomplete' } as const;
  const first = dayNumber(start);
  const last = dayNumber(home);
  if (first === null || last === null) return { status: 'invalid' } as const;
  if (last < first) return { status: 'reversed' } as const;
  const tripDays = last - first + 1;
  const boundary = coverDays === 45 || coverDays === 60 ? {
    lastByCount: iso(first + coverDays - 1),
    nextDay: iso(first + coverDays),
    daysBeyond: Math.max(0, tripDays - coverDays),
  } : null;
  return { status: 'ok', tripDays, boundary } as const;
}
