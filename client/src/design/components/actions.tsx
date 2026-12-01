import { Bell, Heart, MessageCircle, Plus, Settings, Trash } from 'lucide-react';
import { Badge } from '../../ui/Badge.tsx';
import { Button, ButtonLink, type ButtonVariant } from '../../ui/Button.tsx';
import { IconButton, IconLink } from '../../ui/IconButton.tsx';
import { TextLink } from '../../ui/TextLink.tsx';
import { ShowcasePage, Specimen } from '../ShowcasePage.tsx';

const VARIANTS: { variant: ButtonVariant; label: string }[] = [
  { variant: 'primary', label: 'Save changes' },
  { variant: 'secondary', label: 'Cancel' },
  { variant: 'ghost', label: 'Edit' },
  { variant: 'danger', label: 'Delete account' },
  { variant: 'neutral', label: 'Continue with GitHub' },
];

const noop = () => {};

export function ButtonPage() {
  return (
    <ShowcasePage slug="button">
      {(['md', 'sm'] as const).map((size) => (
        <Specimen key={size} title={size === 'md' ? 'Default size' : 'Small size'}>
          {VARIANTS.map(({ variant, label }) => (
            <Button key={variant} variant={variant} size={size} onClick={noop}>
              {label}
            </Button>
          ))}
        </Specimen>
      ))}
      <Specimen title="With an icon">
        <Button icon={Plus} onClick={noop}>
          Add a photo
        </Button>
        <Button variant="secondary" icon={MessageCircle} onClick={noop}>
          Send a message
        </Button>
        <Button variant="danger" icon={Trash} onClick={noop}>
          Delete
        </Button>
      </Specimen>
      <Specimen title="Loading and disabled">
        <Button loading>Saving</Button>
        <Button variant="secondary" loading>
          Sending
        </Button>
        <Button disabled>Save changes</Button>
        <Button variant="danger" disabled>
          Delete account
        </Button>
      </Specimen>
      <Specimen title="As a link">
        <ButtonLink to="/register">Sign up</ButtonLink>
        <ButtonLink to="/login" variant="ghost">
          Log in
        </ButtonLink>
      </Specimen>
    </ShowcasePage>
  );
}

export function IconButtonPage() {
  return (
    <ShowcasePage slug="icon-button">
      <Specimen title="Variants">
        <IconButton icon={Settings} label="Settings" onClick={noop} />
        <IconButton icon={Plus} label="Add a photo" variant="secondary" onClick={noop} />
        <IconButton icon={Heart} label="Crush" variant="primary" onClick={noop} />
        <IconButton icon={Trash} label="Delete photo" variant="danger" onClick={noop} />
      </Specimen>
      <Specimen title="Loading and disabled">
        <IconButton icon={Settings} label="Settings" loading />
        <IconButton icon={Plus} label="Add a photo" variant="secondary" disabled />
      </Specimen>
      <Specimen title="As a link, with a badge">
        <IconLink to="/chat" icon={MessageCircle} label="Chat, 2 unread conversations">
          <Badge count={2} />
        </IconLink>
        <IconLink to="/notifications" icon={Bell} label="Notifications, 128 unread">
          <Badge count={128} />
        </IconLink>
      </Specimen>
    </ShowcasePage>
  );
}

export function TextLinkPage() {
  return (
    <ShowcasePage slug="text-link">
      <Specimen title="Inline">
        <p className="max-w-prose">
          Forgot your password? <TextLink to="/forgot-password">Reset it</TextLink> and you are back in a minute.
        </p>
      </Specimen>
      <Specimen title="Standalone">
        <TextLink to="/notifications">See all</TextLink>
        <TextLink to="/me" className="text-small">
          Add a Profile Picture
        </TextLink>
      </Specimen>
    </ShowcasePage>
  );
}

export function BadgePage() {
  return (
    <ShowcasePage slug="badge">
      <Specimen title="Counts, hidden at zero">
        {[0, 1, 9, 42, 120].map((count) => (
          <IconButton key={count} icon={Bell} label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'} onClick={noop}>
            <Badge count={count} />
          </IconButton>
        ))}
      </Specimen>
    </ShowcasePage>
  );
}
