let fixed: Date | null = null;

export function now(): Date {
  return new Date(fixed ?? Date.now());
}

export function setNow(instant: Date | null): void {
  fixed = instant;
}
