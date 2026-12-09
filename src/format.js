// Turns "15:00" into "3:00 PM"
export function formatTime(time) {
    if (!time) return '';
    const [hours, minutes] = time.split(':').map(Number);
    const suffix = hours >= 12 ? 'PM' : 'AM';
    const hour12 = hours % 12 || 12;
    return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}


// Turns "2026-11-11" into "Wed, Nov 11"
export function formatDate(date) {
  if (!date) return '';
  const [year, month, day] = date.split('-').map(Number);
  // Build the date in local time (month is 0-based in JavaScript)
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}