import { Signpost } from 'lucide-react';
import { ButtonLink } from '../ui/Button.tsx';
import { EmptyState } from '../ui/EmptyState.tsx';

export function NotFoundScreen({ homePath }: { homePath: string }) {
  return (
    <div className="flex flex-col items-center gap-sm">
      <h1 className="text-title">Page not found</h1>
      <EmptyState
        icon={Signpost}
        message="Nothing here. The link may be old or mistyped."
        action={<ButtonLink to={homePath}>Go to the home page</ButtonLink>}
      />
    </div>
  );
}
