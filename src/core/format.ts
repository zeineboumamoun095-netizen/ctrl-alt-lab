import { numberLocale, tr } from './i18n';

export function fmtDuration(s: number | null): string {
  if (s === null) return tr('k.never');
  const r = Math.round(s);
  if (r < 60) return `${r} ${tr('u.s')}`;
  const m = Math.round(r / 60);
  if (m < 60) return `${m} ${tr('u.min')}`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${h} ${tr('u.h')} ${String(mm).padStart(2, '0')}` : `${h} ${tr('u.h')}`;
}

export function fmtClock(t: number): string {
  const s = Math.floor(t);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `T+${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function fmtNumber(v: number, decimals = 0): string {
  return v.toLocaleString(numberLocale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/** Heure de la journée (« 14:05:32 », ou « 14:05 » sans les secondes) à partir de secondes depuis minuit du jour 1. */
export function fmtTimeOfDay(secondsSinceMidnight: number, withSeconds = true): string {
  const s = Math.floor(secondsSinceMidnight);
  const day = Math.floor(s / 86400);
  const r = ((s % 86400) + 86400) % 86400;
  const hh = String(Math.floor(r / 3600)).padStart(2, '0');
  const mm = String(Math.floor((r % 3600) / 60)).padStart(2, '0');
  const ss = String(r % 60).padStart(2, '0');
  const t = withSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
  return day > 0 && withSeconds ? `${tr('day')}${day} ${t}` : t;
}
