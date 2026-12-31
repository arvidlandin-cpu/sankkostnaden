export function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '1900-01-01' || value > '9998-12-31') return null;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isNaN(+date) || date.toISOString().slice(0, 10) !== value ? null : date;
}

const iso = (date: Date) => date.toISOString().slice(0, 10);

export function stockholmToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'Europe/Stockholm', year:'numeric', month:'2-digit', day:'2-digit'
  }).formatToParts(now);
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-');
}

export function planAnnualCheck(value: string, notice: boolean, lead: 30 | 60, today: string) {
  const date = parseDate(value);
  if (!date || !parseDate(today) || (notice && value > today)) return null;
  if (notice) {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + 3);
    const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    date.setUTCDate(Math.min(day, end));
  }
  const reference = iso(date);
  date.setUTCDate(date.getUTCDate() - lead);
  const preferred = iso(date);
  return {
    reference,
    reminder: reference <= today ? null : preferred < today ? today : preferred
  };
}

export function annualCheckIcs(reminder: string, uid: string, now = new Date()) {
  if (!parseDate(reminder) || !/^[0-9a-f-]{36}$/.test(uid)) throw new Error('Ogiltig kalenderpost');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sank Kostnaden//Arskoll//SV','CALSCALE:GREGORIAN',
    'BEGIN:VEVENT','UID:' + uid + '@sankkostnaden.se',
    'DTSTAMP:' + now.toISOString().replace(/[-:]|\.\d{3}/g, ''),
    'DTSTART;VALUE=DATE:' + reminder.replace(/-/g, ''),
    'SUMMARY:Kontrollera ditt avtal',
    'DESCRIPTION:Jamfor villkor och kontrollera uppsagningstiden.',
    'URL:https://sankkostnaden.se/guide/arskoll-fasta-kostnader/#avtalspaminelse',
    'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR',''
  ].join('\r\n');
}
