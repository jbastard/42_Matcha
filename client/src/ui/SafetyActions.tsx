import { Ban, Flag } from 'lucide-react';
import { Button } from './Button.tsx';
import { ConfirmDialog } from './ConfirmDialog.tsx';

type ActionProps = { name: string; onConfirm: () => void; pending?: boolean; defaultOpen?: boolean };

export function BlockAction({ name, onConfirm, pending, defaultOpen }: ActionProps) {
  return (
    <ConfirmDialog
      title={`Block ${name}?`}
      description={`You and ${name} won't see each other anymore. Any crush between you is removed. You can unblock ${name} later in Settings.`}
      confirmLabel="Block"
      onConfirm={onConfirm}
      pending={pending}
      defaultOpen={defaultOpen}
      trigger={
        <Button variant="secondary" size="sm" icon={Ban}>
          Block
        </Button>
      }
    />
  );
}

export function FakeReportAction({ name, onConfirm, pending, defaultOpen }: ActionProps) {
  return (
    <ConfirmDialog
      title={`Report ${name} as a fake profile?`}
      description={`Report this profile if you think it isn't a real person. ${name} is also blocked for you, and a report can't be withdrawn.`}
      confirmLabel="Report"
      onConfirm={onConfirm}
      pending={pending}
      defaultOpen={defaultOpen}
      trigger={
        <Button variant="secondary" size="sm" icon={Flag}>
          Report as fake
        </Button>
      }
    />
  );
}
