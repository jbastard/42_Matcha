import { Search, SearchX } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import type { Criteria, ProfileCardData, Sort } from '../ui/types.ts';
import { CriteriaForm, type CriteriaFormProps, SortControl } from './browse.tsx';
import type { ListStatus } from './DiscoverScreen.tsx';
import { LoadMore, PageTitle, ProfileGrid, ProfileGridSkeleton } from './parts.tsx';

type SearchScreenProps = {
  status: ListStatus | 'idle';
  profiles: ProfileCardData[];
  criteria: Criteria;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
  criteriaForm: Omit<CriteriaFormProps, 'criteria'>;
  onRetry: () => void;
  retrying?: boolean;
  onLoadMore?: () => void;
  loadingMore?: boolean;
};

function Results({ status, profiles, onRetry, retrying, onLoadMore, loadingMore }: SearchScreenProps) {
  if (status === 'idle') {
    return <EmptyState icon={Search} message="Set at least one criterion, then search. Results show up here." />;
  }
  if (status === 'loading') return <ProfileGridSkeleton label="Searching" />;
  if (status === 'error') return <ErrorState message="The search didn't go through." onRetry={onRetry} retrying={retrying} />;
  if (profiles.length === 0) {
    return <EmptyState icon={SearchX} message="No profile matches. Try loosening a criterion." />;
  }
  return (
    <>
      <ProfileGrid profiles={profiles} />
      <LoadMore onLoadMore={onLoadMore} loading={loadingMore} />
    </>
  );
}

export function SearchScreen(props: SearchScreenProps) {
  const { status, criteria, sort, onSortChange, criteriaForm } = props;
  return (
    <div className="flex flex-col gap-md">
      <PageTitle title="Search" />
      <div className="grid gap-md md:grid-cols-3">
        <section aria-labelledby="search-criteria" className="flex flex-col gap-sm self-start rounded-card bg-surface p-md shadow-card">
          <h2 id="search-criteria" className="text-heading">
            Criteria
          </h2>
          <CriteriaForm criteria={criteria} applyLabel="Search" {...criteriaForm} />
        </section>
        <section aria-label="Results" className="flex flex-col gap-sm md:col-span-2">
          {status !== 'idle' && (
            <div className="flex justify-end">
              <SortControl sort={sort} onChange={onSortChange} />
            </div>
          )}
          <Results {...props} />
        </section>
      </div>
    </div>
  );
}
