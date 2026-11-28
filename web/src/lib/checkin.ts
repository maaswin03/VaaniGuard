// Check-in intervals offered on both the helmet and Site Control Settings. One site-wide value, stored in settings.
export const CHECKIN_INTERVALS = [30, 60, 120, 300, 600];

export function intervalLabel(sec: number) {
  return sec % 60 === 0 ? `${sec / 60} min` : `${sec} s`;
}

// The list to show, including a value set elsewhere that isn't one of the standard options.
export function intervalOptions(current: number) {
  return [...new Set([...CHECKIN_INTERVALS, current])].sort((a, b) => a - b);
}
