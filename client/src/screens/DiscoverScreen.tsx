import { SlidersHorizontal, UsersRound } from 'lucide-react';
import { Button } from '../ui/Button.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { EmptyState } from '../ui/EmptyState.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import type { Criteria, ProfileCardData, Sort } from '../ui/types.ts';
import { activeCriteriaCount, CriteriaForm, type CriteriaFormProps, criteriaKey, MapButton, SortControl } from './browse.tsx';
import { LoadMore, PageTitle, ProfileGrid, ProfileGridSkeleton } from './parts.tsx';

export type ListStatus = 'loading' | 'error' | 'ready';

type DiscoverScreenProps = {
  status: ListStatus;
  profiles: ProfileCardData[];
  criteria: Criteria;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
  criteriaForm: Omit<CriteriaFormProps, 'criteria'>;
  criteriaOpen?: boolean;
  onCriteriaOpenChange?: (open: boolean) => void;
  onRetry: () => void;
  retrying?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
  mapSearch?: string;
};

function Results({ status, profiles, criteria, onRetry, retrying, onLoadMore, loadingMore, onReset }: DiscoverScreenProps & { onReset: () => void }) {
  if (status === 'loading') return <ProfileGridSkeleton label="Loading Suggestions" />;
  if (status === 'error') return <ErrorState message="We couldn't load your Suggestions." onRetry={onRetry} retrying={retrying} />;
  if (profiles.length === 0) {
    return activeCriteriaCount(criteria) > 0 ? (
      <EmptyState
        icon={SlidersHorizontal}
        message="Criteria too narrow: nobody fits them all. Loosen one or start over."
        action={
          <Button variant="secondary" onClick={onReset}>
            Reset Criteria
          </Button>
        }
      />
    ) : (
      <EmptyState icon={UsersRound} message="Nobody new around you yet. Check back later." />
    );
  }
  return (
    <>
      <ProfileGrid profiles={profiles} />
      <LoadMore onLoadMore={onLoadMore} loading={loadingMore} />
    </>
  );
}

export function DiscoverScreen(props: DiscoverScreenProps) {
  const { criteria, sort, onSortChange, criteriaForm, criteriaOpen, onCriteriaOpenChange, mapSearch } = props;
  const count = activeCriteriaCount(criteria);
  return (
    <div className="flex flex-col gap-md">
      <PageTitle title="Discover">
        <div className="flex flex-wrap items-end gap-xs">
          {mapSearch !== undefined && <MapButton search={mapSearch} />}
          <SortControl sort={sort} onChange={onSortChange} />
          <Dialog
            title="Criteria"
            description="Narrow your Suggestions. Changes apply when you press Apply."
            open={criteriaOpen}
            onOpenChange={onCriteriaOpenChange}
            trigger={
              <Button variant="secondary" icon={SlidersHorizontal}>
                Criteria{count > 0 && ` (${count})`}
              </Button>
            }
          >
            <CriteriaForm key={criteriaKey(criteria)} criteria={criteria} {...criteriaForm} />
          </Dialog>
        </div>
      </PageTitle>
      <Results {...props} onReset={criteriaForm.onReset} />
    </div>
  );
}
