import { Eye, Heart } from 'lucide-react';
import type { ReactNode } from 'react';
import { EmptyState } from '../ui/EmptyState.tsx';
import { ProfileListRow } from '../ui/ProfileListRow.tsx';
import { Tabs } from '../ui/Tabs.tsx';
import type { ProfileCardData } from '../ui/types.ts';
import { ListPanel, ListSkeleton, LoadMore, PageTitle, profilePath } from './parts.tsx';

export type ActivityTab = 'visitors' | 'crushes' | 'meetups';

export type ActivityEntry = { profile: ProfileCardData; at: string };

type ActivityList = {
  status: 'loading' | 'ready';
  entries: ActivityEntry[];
  onLoadMore?: () => void;
  loadingMore?: boolean;
};

type ActivityScreenProps = {
  tab: ActivityTab;
  onTabChange: (tab: ActivityTab) => void;
  visitors: ActivityList;
  crushes: ActivityList;
  meetups?: ReactNode;
  now?: Date;
};

function List({ list, event, now }: { list: ActivityList; event: 'visited' | 'crushed'; now?: Date }) {
  if (list.status === 'loading') return <ListSkeleton label={event === 'visited' ? 'Loading visitors' : 'Loading Crushes'} />;
  if (list.entries.length === 0) {
    return event === 'visited' ? (
      <EmptyState icon={Eye} message="No visitors yet. Anyone who views your profile shows up here." />
    ) : (
      <EmptyState icon={Heart} message="No crushes yet. Go say hi." />
    );
  }
  return (
    <ListPanel>
      <ul className="flex flex-col divide-y divide-border">
        {list.entries.map(({ profile, at }) => (
          <li key={`${profile.id}-${at}`}>
            <ProfileListRow profile={profile} to={profilePath(profile.id)} event={event} at={at} now={now} />
          </li>
        ))}
      </ul>
      <LoadMore onLoadMore={list.onLoadMore} loading={list.loadingMore} />
    </ListPanel>
  );
}

export function ActivityScreen({ tab, onTabChange, visitors, crushes, meetups, now }: ActivityScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-prose flex-col gap-md">
      <PageTitle title="Activity" />
      <Tabs
        label="Activity"
        value={tab}
        onValueChange={(value) => onTabChange(value as ActivityTab)}
        items={[
          { value: 'visitors', label: 'Visitors', content: <List list={visitors} event="visited" now={now} /> },
          { value: 'crushes', label: 'Crushes received', content: <List list={crushes} event="crushed" now={now} /> },
          ...(meetups ? [{ value: 'meetups', label: 'Meetups', content: meetups }] : []),
        ]}
      />
    </div>
  );
}
