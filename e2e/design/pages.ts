import { BONUS, COMPONENTS, SCREENS, type ShowcaseEntry } from '../../client/src/design/registry.ts';

export type DesignPage = { name: string; path: string };

function pagesOf(entries: ShowcaseEntry[], section: string): DesignPage[] {
  return entries.flatMap(({ slug, states }) => {
    const path = `/_design/${section}/${slug}`;
    if (!states) return [{ name: `${section}-${slug}`, path }];
    return states.map((state) => ({ name: `${section}-${slug}-${state}`, path: `${path}?state=${state}` }));
  });
}

export const DESIGN_PAGES: DesignPage[] = [
  { name: 'index', path: '/_design' },
  ...pagesOf(COMPONENTS, 'components'),
  ...pagesOf(SCREENS, 'screens'),
  ...pagesOf(BONUS, 'bonus'),
];
