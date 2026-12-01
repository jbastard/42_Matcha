export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export function Badge({ count, unit = 'unread' }: { count: number; unit?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className="absolute -top-4xs -right-4xs flex h-badge min-w-badge items-center justify-center rounded-pill bg-accent px-3xs text-caption font-strong text-on-accent"
    >
      {badgeText(count)}
      <span className="sr-only"> {unit}</span>
    </span>
  );
}
