import { CalendarHeart } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState.tsx';
import { MeetupRow } from '../ui/meetup.tsx';
import type { MeetupData } from '../ui/types.ts';
import { ListPanel, ListSkeleton, LoadMore } from './parts.tsx';

type MeetupsTabProps = {
  status: 'loading' | 'ready';
  upcoming: MeetupData[];
  past: MeetupData[];
  onLoadMorePast?: () => void;
  loadingMorePast?: boolean;
};

function MeetupList({ id, title, meetups }: { id: string; title: string; meetups: MeetupData[] }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2xs">
      <h2 id={id} className="text-subheading">
        {title}
      </h2>
      <ul className="flex flex-col divide-y divide-border">
        {meetups.map((meetup) => (
          <li key={meetup.id}>
            <MeetupRow meetup={meetup} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MeetupsTab({ status, upcoming, past, onLoadMorePast, loadingMorePast }: MeetupsTabProps) {
  if (status === 'loading') return <ListSkeleton label="Loading Meetups" />;
  if (upcoming.length === 0 && past.length === 0) {
    return <EmptyState icon={CalendarHeart} message="No Meetups yet. Propose one from a Conversation." />;
  }
  return (
    <ListPanel>
      {upcoming.length > 0 && <MeetupList id="meetups-upcoming" title="Upcoming" meetups={upcoming} />}
      {past.length > 0 && <MeetupList id="meetups-past" title="Past" meetups={past} />}
      <LoadMore onLoadMore={onLoadMorePast} loading={loadingMorePast} />
    </ListPanel>
  );
}
