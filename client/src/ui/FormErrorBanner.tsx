import { CircleExclamationPoint } from 'lucide-react';

export function FormErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-xs rounded-control border border-danger bg-danger-subtle p-xs text-on-danger-subtle"
    >
      <CircleExclamationPoint aria-hidden="true" className="mt-4xs size-icon shrink-0" />
      <p>{message}</p>
    </div>
  );
}
