const SECONDS_PER_MINUTE = 60;

export const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';

export function waitText(retryAfterSeconds: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE));
  return `Too many attempts. Try again in ${minutes === 1 ? '1 minute' : `${minutes} minutes`}.`;
}
