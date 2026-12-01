import { HeartHandshake, MessageCircle } from 'lucide-react';
import { ButtonLink } from './Button.tsx';

export function ConnectionBanner({ name, conversationTo }: { name: string; conversationTo: string }) {
  return (
    <div
      role="status"
      className="flex flex-col gap-sm rounded-card border border-accent bg-accent-subtle p-sm text-on-accent-subtle motion-safe:animate-connection md:flex-row md:items-center"
    >
      <span className="flex size-icon-disc shrink-0 items-center justify-center rounded-circle bg-accent text-on-accent">
        <HeartHandshake aria-hidden="true" className="size-icon-lg motion-safe:animate-crush" />
      </span>
      <p className="grow text-lead">
        <span className="font-strong">It's mutual!</span> You can now chat with {name}.
      </p>
      <ButtonLink to={conversationTo} icon={MessageCircle}>
        Send a message
      </ButtonLink>
    </div>
  );
}
