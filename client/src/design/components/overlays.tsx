import { Ban, Bell, Flag, Ellipsis, Pencil } from 'lucide-react';
import { HUGO, LEA, NOTIFICATIONS, NOW, minutesAgo } from '../../fixtures/people.ts';
import { ProfilePicture } from '../../ui/ProfilePicture.tsx';
import { Button } from '../../ui/Button.tsx';
import { ConfirmDialog } from '../../ui/ConfirmDialog.tsx';
import { Dialog, DialogClose } from '../../ui/Dialog.tsx';
import { DropdownMenu } from '../../ui/DropdownMenu.tsx';
import { IconButton } from '../../ui/IconButton.tsx';
import { NotificationRow } from '../../ui/NotificationRow.tsx';
import { Popover } from '../../ui/Popover.tsx';
import { ProfileListRow } from '../../ui/ProfileListRow.tsx';
import { Tabs } from '../../ui/Tabs.tsx';
import { Toast, ToastProvider, ToastViewport } from '../../ui/Toast.tsx';
import { Tooltip, TooltipProvider } from '../../ui/Tooltip.tsx';
import { ShowcasePage, Specimen, useShowcaseState } from '../ShowcasePage.tsx';

const noop = () => {};

function useOpen(): boolean {
  return useShowcaseState('open') === 'open';
}

export function DialogPage() {
  const open = useOpen();
  return (
    <ShowcasePage slug="dialog">
      <Specimen title="Dialog with a footer">
        <Dialog
          title="Edit your location"
          description="We only keep your neighbourhood, never your exact position."
          defaultOpen={open}
          trigger={<Button variant="secondary">Edit location</Button>}
          footer={
            <>
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <Button>Save location</Button>
            </>
          }
        >
          <p>Le Havre, Sanvic</p>
        </Dialog>
      </Specimen>
    </ShowcasePage>
  );
}

export function ConfirmDialogPage() {
  const open = useOpen();
  return (
    <ShowcasePage slug="confirm-dialog">
      <Specimen title="Destructive confirmation">
        <ConfirmDialog
          title="Delete your account?"
          description="Your profile, photos, crushes and conversations are erased at once. This can't be undone."
          confirmLabel="Delete account"
          onConfirm={noop}
          defaultOpen={open}
          trigger={<Button variant="danger">Delete account</Button>}
        />
      </Specimen>
    </ShowcasePage>
  );
}

export function PopoverPage() {
  const open = useOpen();
  return (
    <ShowcasePage slug="popover">
      <Specimen title="Notifications popover" className="justify-end pb-3xl">
        <Popover
          label="Latest notifications"
          defaultOpen={open}
          trigger={<IconButton icon={Bell} label="Notifications" variant="secondary" />}
        >
          <ul className="flex flex-col gap-3xs">
            {NOTIFICATIONS.slice(0, 3).map((notification) => (
              <li key={notification.id}>
                <NotificationRow notification={notification} to={`/profiles/${notification.actor.id}`} now={NOW} />
              </li>
            ))}
          </ul>
        </Popover>
      </Specimen>
    </ShowcasePage>
  );
}

export function DropdownMenuPage() {
  const open = useOpen();
  return (
    <ShowcasePage slug="dropdown-menu">
      <Specimen title="Profile actions" className="justify-end">
        <DropdownMenu
          defaultOpen={open}
          trigger={<IconButton icon={Ellipsis} label="More actions" variant="secondary" />}
          items={[
            { label: 'Edit', icon: Pencil, onSelect: noop },
            { label: 'Block', icon: Ban, onSelect: noop },
            { label: 'Report as fake', icon: Flag, onSelect: noop, tone: 'danger' },
          ]}
        />
      </Specimen>
    </ShowcasePage>
  );
}

export function TooltipPage() {
  const open = useOpen();
  return (
    <TooltipProvider>
      <ShowcasePage slug="tooltip">
        <Specimen title="On an icon button" className="pt-xl">
          <Tooltip content="Popularity Score goes up when people visit and crush on you." defaultOpen={open}>
            <Button variant="ghost" size="sm">
              What is this?
            </Button>
          </Tooltip>
        </Specimen>
      </ShowcasePage>
    </TooltipProvider>
  );
}

export function ToastPage() {
  return (
    <ToastProvider swipeDirection="right" duration={Number.POSITIVE_INFINITY}>
      <ShowcasePage slug="toast">
        <Specimen title="Shown in the viewport, bottom right on wide screens">
          <p className="text-text-muted">Live notifications and confirmations appear as toasts.</p>
        </Specimen>
      </ShowcasePage>
      <Toast
        tone="romance"
        defaultOpen
        title={`It's mutual! You can now chat with ${LEA.firstName}.`}
        leading={<ProfilePicture name={LEA.firstName} src={LEA.profilePictureUrl} size="sm" decorative />}
        action={{ label: 'Chat', altText: `Open your conversation with ${LEA.firstName}`, onClick: noop }}
      />
      <Toast defaultOpen title="Your account is deleted." description="Thanks for the time you spent on Matcha." />
      <ToastViewport />
    </ToastProvider>
  );
}

export function TabsPage() {
  return (
    <ShowcasePage slug="tabs">
      <Specimen title="Activity tabs" layout="column">
        <Tabs
          label="Activity"
          items={[
            {
              value: 'visitors',
              label: 'Visitors',
              count: 2,
              content: (
                <ul className="flex flex-col gap-3xs">
                  {[LEA, HUGO].map((profile, index) => (
                    <li key={profile.id}>
                      <ProfileListRow
                        profile={profile}
                        to={`/profiles/${profile.id}`}
                        event="visited"
                        at={minutesAgo(15 + index * 600)}
                        now={NOW}
                      />
                    </li>
                  ))}
                </ul>
              ),
            },
            { value: 'crushes', label: 'Crushes received', content: <p>No crushes yet. Go say hi.</p> },
          ]}
        />
      </Specimen>
    </ShowcasePage>
  );
}
