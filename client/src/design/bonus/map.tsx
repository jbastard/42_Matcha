import { useState } from 'react';
import { TAGS } from '../../fixtures/people.ts';
import { LE_HAVRE, MAP_POINTS } from '../../fixtures/bonus.ts';
import { DEFAULT_CRITERIA, LEA_DETAIL, NARROW_CRITERIA, SUGGESTIONS } from '../../fixtures/screens.ts';
import { DiscoverScreen } from '../../screens/DiscoverScreen.tsx';
import { type MapPreview, MapScreen } from '../../screens/MapScreen.tsx';
import { SearchScreen } from '../../screens/SearchScreen.tsx';
import type { Sort } from '../../ui/types.ts';
import { noop, ScreenFrame, useScreenState, VISITORS } from '../ScreenFrame.tsx';

function useCriteriaForm() {
  const [query, setQuery] = useState('');
  const tagSuggestions = query === '' ? [] : TAGS.filter((tag) => tag.includes(query.toLowerCase())).slice(0, 10);
  return { onApply: noop, onReset: noop, tagSuggestions, onTagQueryChange: setQuery };
}

const READY_PREVIEW: MapPreview = { status: 'ready', card: { ...LEA_DETAIL, online: true } };

export function MapPage() {
  const state = useScreenState('map');
  const criteriaForm = useCriteriaForm();
  const [preview, setPreview] = useState<MapPreview | null>(state === 'preview' ? READY_PREVIEW : state === 'gone' ? { status: 'unavailable' } : null);
  return (
    <ScreenFrame slug="map" visitor={VISITORS.complete} bonus>
      <MapScreen
        key={state}
        origin={LE_HAVRE}
        points={state === 'nobody' || state === 'loading' || state === 'error' ? [] : MAP_POINTS}
        status={state === 'loading' ? 'loading' : state === 'error' ? 'error' : 'ready'}
        capped={state === 'capped'}
        onRetry={noop}
        criteria={state === 'nobody' || state === 'criteria' ? NARROW_CRITERIA : DEFAULT_CRITERIA}
        criteriaForm={criteriaForm}
        criteriaOpen={state === 'criteria' ? true : undefined}
        onSelect={() => setPreview(READY_PREVIEW)}
        preview={preview}
        onClosePreview={() => setPreview(null)}
        tiles={false}
      />
    </ScreenFrame>
  );
}

export function MapEntryPage() {
  const state = useScreenState('mapentry');
  const criteriaForm = useCriteriaForm();
  const [sort, setSort] = useState<Sort>(null);
  return (
    <ScreenFrame slug="mapentry" visitor={VISITORS.complete} bonus>
      {state === 'search' ? (
        <SearchScreen
          status="ready"
          profiles={SUGGESTIONS.slice(0, 4)}
          criteria={NARROW_CRITERIA}
          sort={sort}
          onSortChange={setSort}
          criteriaForm={criteriaForm}
          onRetry={noop}
          mapSearch="?ageMin=25&ageMax=35&tags=sailing"
        />
      ) : (
        <DiscoverScreen
          status="ready"
          profiles={SUGGESTIONS}
          criteria={DEFAULT_CRITERIA}
          sort={sort}
          onSortChange={setSort}
          criteriaForm={criteriaForm}
          onRetry={noop}
          mapSearch=""
        />
      )}
    </ScreenFrame>
  );
}
