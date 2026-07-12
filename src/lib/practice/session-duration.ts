export function clampSessionDuration(seconds: number, maxSeconds: number): number {
  return Math.max(1, Math.min(seconds, maxSeconds));
}
