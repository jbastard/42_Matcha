import { Button } from './Button.tsx';
import { ProviderLogo } from './ProviderLogo.tsx';
import type { Provider } from './types.ts';

export const PROVIDER_NAMES: Record<Provider, string> = { '42': '42', github: 'GitHub' };

export type OAuthErrorCode = 'email_not_verified' | 'session_changed' | 'cancelled' | 'expired' | 'provider_unavailable' | 'identity_taken';

export function oauthErrorText(code: OAuthErrorCode): string {
  switch (code) {
    case 'email_not_verified':
      return 'Your email is not verified yet. Check your inbox, or get a new link.';
    case 'session_changed':
      return 'You logged in as someone else meanwhile. Log in again, then link from Settings.';
    case 'cancelled':
      return 'You cancelled at the provider. Nothing changed.';
    case 'expired':
      return 'That attempt took too long or was replaced by a newer one. Try again.';
    case 'provider_unavailable':
      return 'The provider is not answering right now. Try again later or use your password.';
    case 'identity_taken':
      return 'This identity is already linked to another Matcha user.';
  }
}

type ProviderButtonsProps = {
  providers: Provider[];
  onContinue: (provider: Provider) => void;
  pending?: Provider;
};

export function ProviderButtons({ providers, onContinue, pending }: ProviderButtonsProps) {
  if (providers.length === 0) return null;
  return (
    <div className="flex flex-col gap-xs">
      <p className="flex items-center gap-xs text-small text-text-muted before:h-hairline before:grow before:bg-border after:h-hairline after:grow after:bg-border">
        or
      </p>
      {providers.map((provider) => (
        <Button key={provider} variant="secondary" loading={pending === provider} disabled={pending !== undefined && pending !== provider} onClick={() => onContinue(provider)}>
          {pending !== provider && <ProviderLogo provider={provider} />}
          Continue with {PROVIDER_NAMES[provider]}
        </Button>
      ))}
    </div>
  );
}
