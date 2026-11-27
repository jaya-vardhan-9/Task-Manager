/** Today's date as a YYYY-MM-DD string in the local timezone (for <input type="date"> min attrs). */
export function todayISODate(): string {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function initials(name?: string): string {
  if (!name?.trim()) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function cn(...classes: (string | undefined | null | false | Record<string, boolean>)[]): string {
  return classes.flatMap(cls => {
    if (!cls || typeof cls === 'boolean') return [];
    if (typeof cls === 'object') {
      return Object.entries(cls)
        .filter(([, value]) => value)
        .map(([key]) => key);
    }
    return cls;
  }).join(' ');
}

export function formatDate(date: string | undefined): string {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(date: string | undefined): string {
  if (!date) return '';
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeDate(date: string | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  const now = new Date();
  const diffHours = Math.abs(now.getTime() - d.getTime()) / 36e5;

  if (diffHours < 1) return 'Just now';
  if (diffHours < 24) return `${Math.floor(diffHours)} hour${Math.floor(diffHours) > 1 ? 's' : ''} ago`;

  return formatDate(date);
}