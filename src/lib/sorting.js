/** Note list sorting and Apple Notes-style date groups. */
export const SORTS = {
  updated: { label: 'Date Edited', field: 'updated_at' },
  created: { label: 'Date Created', field: 'created_at' },
  title: { label: 'Title', field: 'title' },
};

export const DEFAULT_SORT = { by: 'updated', group: true };

export const displayDateField = (by) => by === 'created' ? 'created_at' : 'updated_at';

// Postgres timestamps can carry digits beyond Date.parse's millisecond precision.
const subMilliseconds = (iso) => Number(`0.${/\.\d{3}(\d+)/.exec(iso)?.[1] || '0'}`);

const newestFirst = (a, b) => {
  const aTime = Date.parse(a);
  const bTime = Date.parse(b);
  if (Number.isNaN(aTime)) return Number.isNaN(bTime) ? 0 : 1;
  if (Number.isNaN(bTime)) return -1;
  return bTime - aTime || subMilliseconds(b) - subMilliseconds(a);
};

/** Pinned first, then by the chosen field (newest first, or A–Z for titles). */
export const sortNotes = (notes, by = 'updated') => {
  const field = SORTS[by]?.field || 'updated_at';
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (by === 'title') {
      return (a.title || '').localeCompare(b.title || '', undefined, { sensitivity: 'base', numeric: true })
        || newestFirst(a.updated_at, b.updated_at);
    }
    return newestFirst(a[field] || a.updated_at, b[field] || b.updated_at);
  });
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const calendarDaysAgo = (date, now) => Math.round((startOfDay(now) - startOfDay(date)) / 86400000);

/** The short date shown on a note row or gallery card. */
export const formatNoteDate = (iso, now = new Date()) => {
  const date = new Date(iso);
  const days = calendarDaysAgo(date, now);
  if (days === 0) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (days < 7) return date.toLocaleDateString([], { weekday: 'long' });
  return date.toLocaleDateString([], { day: 'numeric', month: 'short', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

/** "Today", "Yesterday", "Previous 7 Days", "Previous 30 Days", "March", "2025". */
export const dateGroup = (iso, now = new Date()) => {
  const date = new Date(iso);
  const days = calendarDaysAgo(date, now);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'Previous 7 Days';
  if (days < 30) return 'Previous 30 Days';
  if (date.getFullYear() === now.getFullYear()) return date.toLocaleDateString([], { month: 'long' });
  return String(date.getFullYear());
};
