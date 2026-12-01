import clsx from 'clsx';

export const MIN_PASSWORD_LENGTH = 10;

const LEVELS = [
  { label: 'Too short', tone: 'bg-danger', text: 'text-danger' },
  { label: 'Fair', tone: 'bg-warning', text: 'text-warning' },
  { label: 'Good', tone: 'bg-success', text: 'text-success' },
  { label: 'Strong', tone: 'bg-success', text: 'text-success' },
];

export function strengthLevel(password: string): number {
  if (password.length < MIN_PASSWORD_LENGTH) return 0;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((pattern) => pattern.test(password)).length;
  if (password.length >= 16 || (password.length >= 12 && variety >= 3)) return 3;
  return password.length >= 12 || variety >= 3 ? 2 : 1;
}

export function PasswordStrength({ password }: { password: string }) {
  const level = strengthLevel(password);
  const { label, tone, text } = LEVELS[level];
  return (
    <div className="flex flex-col gap-3xs">
      <div aria-hidden="true" className="grid grid-cols-4 gap-3xs">
        {LEVELS.map((step, index) => (
          <span
            key={step.label}
            className={clsx('h-track rounded-pill', password !== '' && index <= level ? tone : 'bg-surface-muted')}
          />
        ))}
      </div>
      <p className="text-small text-text-muted">
        {password !== '' && (
          <span className={clsx('font-label', text)}>{label}. </span>
        )}
        At least {MIN_PASSWORD_LENGTH} characters. Avoid common words and your own names.
      </p>
    </div>
  );
}
