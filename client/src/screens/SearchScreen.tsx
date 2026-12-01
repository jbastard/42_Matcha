import { SearchX } from 'lucide-react';
import { EmptyState } from '../ui/EmptyState.tsx';
import { ErrorState } from '../ui/ErrorState.tsx';
import type { Criteria, ProfileCardData, Sort } from '../ui/types.ts';
import { CriteriaForm, type CriteriaFormProps, criteriaKey, MapButton, SortControl } from './browse.tsx';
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
  mapSearch?: string;
};

function Results({ status, profiles, onRetry, retrying, onLoadMore, loadingMore }: SearchScreenProps & { status: ListStatus }) {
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
  const { status, criteria, sort, onSortChange, criteriaForm, mapSearch } = props;
  const form = (
    <section aria-labelledby="search-criteria" className="flex flex-col gap-sm self-start rounded-card bg-surface p-md shadow-card">
      <h2 id="search-criteria" className="text-heading">
        Criteria
      </h2>
      <CriteriaForm key={criteriaKey(criteria)} criteria={criteria} {...criteriaForm} />
    </section>
  );
  return (
    <div className="flex flex-col gap-md">
      <PageTitle title="Search">{mapSearch !== undefined && <MapButton search={mapSearch} />}</PageTitle>
      {status === 'idle' ? (
        <div className="w-full max-w-prose">{form}</div>
      ) : (
        <div className="grid gap-md md:grid-cols-3">
          {form}
          <section aria-label="Results" className="flex flex-col gap-sm md:col-span-2">
            <div className="flex justify-end">
              <SortControl sort={sort} onChange={onSortChange} />
            </div>
            <Results {...props} status={status} />
          </section>
        </div>
      )}
    </div>
  );
}
