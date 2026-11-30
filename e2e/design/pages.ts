import { BONUS, COMPONENTS, SCREENS } from '../../client/src/design/registry.ts';

export type DesignPage = { name: string; path: string };

export const DESIGN_PAGES: DesignPage[] = [
  { name: 'index', path: '/_design' },
  ...COMPONENTS.map(({ slug }) => ({ name: `components-${slug}`, path: `/_design/components/${slug}` })),
  ...SCREENS.map(({ slug }) => ({ name: `screens-${slug}`, path: `/_design/screens/${slug}` })),
  ...BONUS.map(({ slug }) => ({ name: `bonus-${slug}`, path: `/_design/bonus/${slug}` })),
];
