import { LEA } from '../../fixtures/people.ts';
import { ConnectionBanner } from '../../ui/ConnectionBanner.tsx';
import { CrushButton } from '../../ui/CrushButton.tsx';
import { BlockAction, FakeReportAction } from '../../ui/SafetyActions.tsx';
import type { Relation } from '../../ui/types.ts';
import { ShowcasePage, Specimen, useShowcaseState } from '../ShowcasePage.tsx';

const noop = () => {};
const NONE: Relation = { crushedByMe: false, crushedMe: false, connected: false };

export function CrushButtonPage() {
  const state = useShowcaseState('all');
  if (state === 'uncrush-open') {
    return (
      <ShowcasePage slug="crush-button">
        <Specimen title="Connected, Uncrush confirmation">
          <CrushButton
            name={LEA.firstName}
            relation={{ crushedByMe: true, crushedMe: true, connected: true }}
            hasProfilePicture
            onCrush={noop}
            onUncrush={noop}
            uncrushOpen
          />
        </Specimen>
      </ShowcasePage>
    );
  }
  return (
    <ShowcasePage slug="crush-button">
      <Specimen title="No relation yet">
        <CrushButton name={LEA.firstName} relation={NONE} hasProfilePicture onCrush={noop} onUncrush={noop} />
      </Specimen>
      <Specimen title="Crushed you">
        <CrushButton name={LEA.firstName} relation={{ ...NONE, crushedMe: true }} hasProfilePicture onCrush={noop} onUncrush={noop} />
      </Specimen>
      <Specimen title="Crush sent">
        <CrushButton name={LEA.firstName} relation={{ ...NONE, crushedByMe: true }} hasProfilePicture onCrush={noop} onUncrush={noop} />
      </Specimen>
      <Specimen title="Connected">
        <CrushButton
          name={LEA.firstName}
          relation={{ crushedByMe: true, crushedMe: true, connected: true }}
          hasProfilePicture
          onCrush={noop}
          onUncrush={noop}
        />
      </Specimen>
      <Specimen title="Viewer without a Profile Picture">
        <CrushButton name={LEA.firstName} relation={NONE} hasProfilePicture={false} onCrush={noop} onUncrush={noop} />
      </Specimen>
      <Specimen title="Sending">
        <CrushButton name={LEA.firstName} relation={NONE} hasProfilePicture onCrush={noop} onUncrush={noop} pending />
      </Specimen>
    </ShowcasePage>
  );
}

export function ConnectionBannerPage() {
  return (
    <ShowcasePage slug="connection-banner">
      <Specimen title="New Connection" layout="column">
        <ConnectionBanner name={LEA.firstName} conversationTo="/chat/c1" />
      </Specimen>
    </ShowcasePage>
  );
}

export function SafetyActionsPage() {
  const state = useShowcaseState('block-open');
  return (
    <ShowcasePage slug="safety-actions">
      <Specimen title="On Profile view">
        <BlockAction name={LEA.firstName} onConfirm={noop} defaultOpen={state === 'block-open'} />
        <FakeReportAction name={LEA.firstName} onConfirm={noop} defaultOpen={state === 'report-open'} />
      </Specimen>
    </ShowcasePage>
  );
}
