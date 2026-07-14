export function clampSessionDuration(seconds: number, maxSeconds: number): number {
  return Math.max(1, Math.min(seconds, maxSeconds));
}

export function computeSessionDuration(startedAtMs: number, nowMs: number, maxSeconds: number): number {
  return clampSessionDuration(Math.floor((nowMs - startedAtMs) / 1000), maxSeconds);
}
