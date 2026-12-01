import { useState } from 'react';
import { LEA, MESSAGES, PHOTOS, refOf } from '../../fixtures/people.ts';
import { LEA_DETAIL } from '../../fixtures/screens.ts';
import { ConversationScreen } from '../../screens/ConversationScreen.tsx';
import { CallButtons, CallOverlay, type CallOutcome, type CallPhase, IncomingCallDialog } from '../../ui/calls.tsx';
import type { CallKind } from '../../ui/types.ts';
import { noop, ScreenFrame, useScreenState, VISITORS } from '../ScreenFrame.tsx';

function ChatWithCalls({ online }: { online: boolean }) {
  const [draft, setDraft] = useState('');
  return (
    <ConversationScreen
      status="ready"
      other={{ ...LEA_DETAIL, online }}
      open
      messages={MESSAGES}
      draft={draft}
      onDraftChange={setDraft}
      onSend={noop}
      headerActions={<CallButtons onCall={noop} unavailableReason={online ? undefined : `${LEA.firstName} is not online`} />}
    />
  );
}

export function CallChatPage() {
  const state = useScreenState('callchat');
  return (
    <ScreenFrame slug="callchat" visitor={VISITORS.complete} bonus>
      <ChatWithCalls key={state} online={state === 'available'} />
    </ScreenFrame>
  );
}

export function IncomingPage() {
  const state = useScreenState('incoming');
  const [dismissed, setDismissed] = useState<string | null>(null);
  const hide = () => setDismissed(state);
  return (
    <ScreenFrame
      slug="incoming"
      visitor={VISITORS.complete}
      bonus
      overlay={
        dismissed !== state && (
          <IncomingCallDialog caller={refOf(LEA)} kind={state === 'video' ? 'video' : 'audio'} onAccept={hide} onDecline={hide} />
        )
      }
    >
      <ChatWithCalls online />
    </ScreenFrame>
  );
}

const OVERLAY: Record<string, { phase: CallPhase; kind: CallKind; outcome?: CallOutcome; seconds?: number; cameraOff?: boolean }> = {
  outgoing: { phase: 'outgoing', kind: 'video' },
  connecting: { phase: 'connecting', kind: 'audio' },
  audio: { phase: 'active', kind: 'audio', seconds: 252 },
  video: { phase: 'active', kind: 'video', seconds: 75 },
  camera: { phase: 'active', kind: 'video', seconds: 75, cameraOff: true },
  ended: { phase: 'ended', kind: 'audio', outcome: 'completed', seconds: 252 },
  missed: { phase: 'ended', kind: 'audio', outcome: 'missed' },
  failed: { phase: 'ended', kind: 'video', outcome: 'failed' },
  busy: { phase: 'ended', kind: 'audio', outcome: 'callee_busy' },
};

export function OverlayPage() {
  const state = useScreenState('overlay');
  const call = OVERLAY[state] ?? OVERLAY.outgoing;
  const [muted, setMuted] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const hide = () => setDismissed(state);
  return (
    <ScreenFrame
      slug="overlay"
      visitor={VISITORS.complete}
      bonus
      overlay={
        dismissed !== state && (
          <CallOverlay
            {...call}
            other={refOf(LEA)}
            muted={muted}
            remoteVideo={<img src={PHOTOS.lea} alt={`${LEA.firstName}'s video`} className="size-full object-cover" />}
            localVideo={<img src={PHOTOS.tom} alt="Your video" className="size-full object-cover" />}
            onCancel={hide}
            onHangUp={hide}
            onToggleMute={() => setMuted(!muted)}
            onToggleCamera={noop}
            onClose={hide}
          />
        )
      }
    >
      <ChatWithCalls online />
    </ScreenFrame>
  );
}
