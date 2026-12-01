import * as AlertDialog from '@radix-ui/react-alert-dialog';
import clsx from 'clsx';
import { Mic, MicOff, Phone, PhoneIncoming, PhoneOff, Video, VideoOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './Button.tsx';
import { dialogClasses, overlayClasses } from './Dialog.tsx';
import { IconButton } from './IconButton.tsx';
import { ProfilePicture } from './ProfilePicture.tsx';
import { Tooltip } from './Tooltip.tsx';
import type { CallKind, UserRef } from './types.ts';

const KIND_LABEL: Record<CallKind, string> = { audio: 'Audio call', video: 'Video call' };

export type CallOutcome =
  | 'completed'
  | 'missed'
  | 'declined'
  | 'failed'
  | 'connection_broken'
  | 'cancelled'
  | 'callee_offline'
  | 'callee_busy'
  | 'rate_limited';

export function callOutcomeText(outcome: CallOutcome, name: string, duration: string | null): string {
  switch (outcome) {
    case 'completed':
      return duration ? `Call ended, ${duration}` : 'Call ended';
    case 'missed':
      return 'No answer';
    case 'declined':
      return 'Declined';
    case 'failed':
      return 'The call could not connect';
    case 'connection_broken':
      return 'Connection ended';
    case 'cancelled':
      return 'Call cancelled';
    case 'callee_offline':
      return `${name} is not online anymore`;
    case 'callee_busy':
      return `${name} is already in a call`;
    case 'rate_limited':
      return 'Too many calls in a short time. Try again in a few minutes.';
  }
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
}

export function CallButtons({ unavailableReason, onCall }: { unavailableReason?: string; onCall: (kind: CallKind) => void }) {
  const buttons = (['audio', 'video'] as const).map((kind) => (
    <IconButton
      key={kind}
      icon={kind === 'audio' ? Phone : Video}
      label={KIND_LABEL[kind]}
      aria-disabled={unavailableReason ? true : undefined}
      onClick={() => !unavailableReason && onCall(kind)}
      className={clsx(unavailableReason && 'cursor-not-allowed opacity-60')}
    />
  ));
  if (!unavailableReason) return <>{buttons}</>;
  return (
    <>
      {buttons.map((button) => (
        <Tooltip key={button.key} content={unavailableReason}>
          {button}
        </Tooltip>
      ))}
    </>
  );
}

type IncomingCallDialogProps = {
  caller: UserRef;
  kind: CallKind;
  onAccept: (withCamera: boolean) => void;
  onDecline: () => void;
  open?: boolean;
};

export function IncomingCallDialog({ caller, kind, onAccept, onDecline, open = true }: IncomingCallDialogProps) {
  return (
    <AlertDialog.Root open={open}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlayClasses}>
          <AlertDialog.Content className={clsx(dialogClasses, 'items-center text-center')}>
            <ProfilePicture name={caller.username} src={caller.profilePictureUrl} size="lg" decorative />
            <AlertDialog.Title className="text-heading">{caller.username} is calling</AlertDialog.Title>
            <AlertDialog.Description className="flex items-center gap-2xs text-text-muted">
              <PhoneIncoming aria-hidden="true" className="size-icon" />
              {KIND_LABEL[kind]}
            </AlertDialog.Description>
            <div className="flex w-full flex-col gap-2xs">
              <Button icon={kind === 'audio' ? Phone : Video} onClick={() => onAccept(true)}>
                Accept
              </Button>
              {kind === 'video' && (
                <Button variant="secondary" icon={VideoOff} onClick={() => onAccept(false)}>
                  Accept without camera
                </Button>
              )}
              <Button variant="danger" icon={PhoneOff} onClick={onDecline}>
                Decline
              </Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Overlay>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export type CallPhase = 'outgoing' | 'connecting' | 'active' | 'ended';

type CallOverlayProps = {
  phase: CallPhase;
  kind: CallKind;
  other: UserRef;
  seconds?: number;
  outcome?: CallOutcome;
  muted?: boolean;
  cameraOff?: boolean;
  remoteCameraOff?: boolean;
  remoteVideo?: ReactNode;
  localVideo?: ReactNode;
  onCancel: () => void;
  onHangUp: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onClose: () => void;
};

export function CallOverlay({
  phase,
  kind,
  other,
  seconds = 0,
  outcome = 'completed',
  muted = false,
  cameraOff = false,
  remoteCameraOff = false,
  remoteVideo,
  localVideo,
  onCancel,
  onHangUp,
  onToggleMute,
  onToggleCamera,
  onClose,
}: CallOverlayProps) {
  const name = other.username;
  const showVideo = phase === 'active' && kind === 'video' && !remoteCameraOff;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="call-title" className="fixed inset-none z-50 flex flex-col bg-background text-text">
      <div className="relative flex grow flex-col items-center justify-center gap-sm p-md text-center">
        {showVideo ? (
          <div className="absolute inset-none bg-surface-muted">{remoteVideo}</div>
        ) : (
          <ProfilePicture name={name} src={other.profilePictureUrl} size="lg" decorative />
        )}
        <div className={clsx('relative flex flex-col items-center gap-3xs', showVideo && 'mt-auto rounded-card bg-surface-raised px-sm py-2xs shadow-overlay')}>
          <h2 id="call-title" className="text-heading">
            {phase === 'outgoing' && `Calling ${name}`}
            {phase === 'connecting' && `Connecting to ${name}`}
            {phase === 'active' && name}
            {phase === 'ended' && callOutcomeText(outcome, name, seconds > 0 ? formatDuration(seconds) : null)}
          </h2>
          <p role="status" className="text-text-muted">
            {phase === 'outgoing' && `${KIND_LABEL[kind]}, ringing...`}
            {phase === 'connecting' && 'Setting up the call...'}
            {phase === 'active' && <time>{formatDuration(seconds)}</time>}
            {phase === 'ended' && 'This closes in a few seconds.'}
          </p>
        </div>
        {phase === 'active' && kind === 'video' && (
          <div className="absolute right-sm bottom-sm aspect-portrait w-1/4 overflow-hidden rounded-card border-2 border-surface bg-surface-muted shadow-overlay md:w-1/6">
            {cameraOff ? (
              <div className="flex size-full items-center justify-center text-text-muted">
                <VideoOff aria-hidden="true" className="size-icon-lg" />
                <span className="sr-only">Your camera is off</span>
              </div>
            ) : (
              localVideo
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-sm border-t border-border bg-surface p-sm">
        {phase === 'outgoing' && (
          <Button variant="danger" icon={PhoneOff} onClick={onCancel}>
            Cancel
          </Button>
        )}
        {(phase === 'connecting' || phase === 'active') && (
          <>
            <IconButton icon={muted ? MicOff : Mic} label="Mute" aria-pressed={muted} variant="secondary" onClick={onToggleMute} />
            {kind === 'video' && (
              <IconButton icon={cameraOff ? VideoOff : Video} label="Camera off" aria-pressed={cameraOff} variant="secondary" onClick={onToggleCamera} />
            )}
            <Button variant="danger" icon={PhoneOff} onClick={onHangUp}>
              Hang up
            </Button>
          </>
        )}
        {phase === 'ended' && (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
    </div>
  );
}
