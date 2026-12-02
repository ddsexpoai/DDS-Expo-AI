/** Turns internal status codes such as "IN_PROGRESS" or "PENDING_APPROVAL" into readable labels. */
export function formatStatus(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  const text = String(value).replace(/[_-]+/g, ' ').trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
