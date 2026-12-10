// Interpolate only between percentages already confirmed by the quiz API.
// A delayed server response never creates artificial progress.
export function progressAnimationDuration(from: number, to: number): number {
  // Spread discrete API updates over roughly one polling interval, instead of a short jump.
  return Math.min(2400, 900 + Math.abs(to - from) * 20);
}
export function interpolateProgress(from: number, to: number, elapsed: number, duration: number): number {
  if (duration <= 0 || elapsed >= duration) return to;
  if (elapsed <= 0) return from;
  return from + (to - from) * (elapsed / duration);
}

// Truncate rather than round up; 100 is reserved for actual completion.
export function displayedProgressPercent(value: number): number {
  return Math.floor(Math.max(0, Math.min(100, value)) * 10) / 10;
}
