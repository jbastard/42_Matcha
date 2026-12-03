import { PageTitle } from '../screens/parts.tsx';

export function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className="flex flex-col gap-xs">
      <PageTitle title={title} />
      <p className="max-w-prose text-lead text-text-muted">This page is on its way.</p>
    </div>
  );
}
