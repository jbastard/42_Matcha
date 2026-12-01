import type { Counts, UserRef } from '../types.ts';

export type Visitor =
  | { state: 'logged-out' }
  | { state: 'incomplete'; user: UserRef }
  | { state: 'complete'; user: UserRef; counts: Counts };

export function homeOf(visitor: Visitor): string {
  if (visitor.state === 'logged-out') return '/';
  return visitor.state === 'incomplete' ? '/onboarding' : '/discover';
}
