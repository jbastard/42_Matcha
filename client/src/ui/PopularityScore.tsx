export function PopularityScore({ score }: { score: number }) {
  return (
    <div className="flex flex-col gap-3xs">
      <div className="flex items-baseline justify-between gap-xs">
        <span className="text-small text-text-muted">Popularity Score</span>
        <span className="text-lead font-strong">
          {score}
          <span className="text-small font-regular text-text-muted"> / 100</span>
        </span>
      </div>
      <div aria-hidden="true" className="h-2xs overflow-hidden rounded-pill bg-surface-muted">
        <div className="h-full rounded-pill bg-primary" style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}
