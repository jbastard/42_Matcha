import { CircleExclamationPoint, RefreshCw } from 'lucide-react';
import { Button } from './Button.tsx';

type ErrorStateProps = { message: string; onRetry: () => void; retrying?: boolean };

export function ErrorState({ message, onRetry, retrying = false }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-sm px-sm py-xl text-center">
      <CircleExclamationPoint aria-hidden="true" className="size-avatar-sm text-danger" />
      <p className="max-w-prose text-lead">{message}</p>
      <Button variant="secondary" icon={RefreshCw} loading={retrying} onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
