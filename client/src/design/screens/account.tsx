import { ConfirmEmailScreen, type ConfirmEmailStatus } from '../../screens/ConfirmEmailScreen.tsx';
import { EmailVerificationScreen } from '../../screens/EmailVerificationScreen.tsx';
import { ForgotPasswordScreen } from '../../screens/ForgotPasswordScreen.tsx';
import { LandingScreen } from '../../screens/LandingScreen.tsx';
import { LogInScreen, type LogInOutcome } from '../../screens/LogInScreen.tsx';
import { NotFoundScreen } from '../../screens/NotFoundScreen.tsx';
import { ResetPasswordScreen } from '../../screens/ResetPasswordScreen.tsx';
import { SignUpScreen } from '../../screens/SignUpScreen.tsx';
import { noop, ScreenFrame, useScreenState, VISITORS } from '../ScreenFrame.tsx';

const FILLED_SIGN_UP = { email: 'sam.k@example', username: 'Sam K', firstName: 'Sam', lastName: 'Kowalski', password: 'password12' };

export function LandingPage() {
  return (
    <ScreenFrame slug="landing" visitor={VISITORS.loggedOut}>
      <LandingScreen />
    </ScreenFrame>
  );
}

export function SignUpPage() {
  const state = useScreenState('signup');
  return (
    <ScreenFrame slug="signup" visitor={VISITORS.loggedOut}>
      <SignUpScreen
        key={state}
        onSubmit={noop}
        sentTo={state === 'sent' ? 'sam.k@example.com' : undefined}
        initialValues={state === 'errors' ? FILLED_SIGN_UP : undefined}
        errors={
          state === 'errors'
            ? {
                email: 'Enter a valid email address, like name@example.com.',
                username: 'Use 3 to 20 lowercase letters, digits or underscores.',
                password: 'This password is too common. Pick something less guessable.',
              }
            : undefined
        }
      />
    </ScreenFrame>
  );
}

const LOG_IN_OUTCOMES: Record<string, LogInOutcome | undefined> = {
  wrong: { kind: 'invalid-credentials' },
  unverified: { kind: 'unverified', resend: 'idle' },
  resent: { kind: 'unverified', resend: 'sent' },
  limited: { kind: 'rate-limited', retryAfterMinutes: 12 },
};

export function LogInPage() {
  const state = useScreenState('login');
  return (
    <ScreenFrame slug="login" visitor={VISITORS.loggedOut}>
      <LogInScreen
        key={state}
        onSubmit={noop}
        onResend={noop}
        outcome={LOG_IN_OUTCOMES[state]}
        initialValues={state === 'form' ? undefined : { username: 'sam.k', password: 'not-my-password' }}
      />
    </ScreenFrame>
  );
}

export function VerifyPage() {
  const state = useScreenState('verify');
  return (
    <ScreenFrame slug="verify" visitor={VISITORS.loggedOut}>
      <EmailVerificationScreen status={state === 'verified' ? 'done' : state === 'invalid' ? 'invalid' : 'pending'} />
    </ScreenFrame>
  );
}

export function ForgotPage() {
  const state = useScreenState('forgot');
  return (
    <ScreenFrame slug="forgot" visitor={VISITORS.loggedOut}>
      <ForgotPasswordScreen onSubmit={noop} sent={state === 'sent'} />
    </ScreenFrame>
  );
}

export function ResetPage() {
  const state = useScreenState('reset');
  return (
    <ScreenFrame slug="reset" visitor={VISITORS.loggedOut}>
      <ResetPasswordScreen status={state === 'done' ? 'done' : state === 'invalid' ? 'invalid' : 'form'} onSubmit={noop} initialPassword="tide-pool-lantern" />
    </ScreenFrame>
  );
}

const CONFIRM_STATUS: Record<string, ConfirmEmailStatus> = { confirming: 'pending', confirmed: 'done', invalid: 'invalid', taken: 'taken' };

export function ConfirmPage() {
  const status = CONFIRM_STATUS[useScreenState('confirm')] ?? 'pending';
  return (
    <ScreenFrame slug="confirm" visitor={VISITORS.loggedOut}>
      <ConfirmEmailScreen status={status} email="sam.kowalski@example.com" />
    </ScreenFrame>
  );
}

export function MissingPage() {
  return (
    <ScreenFrame slug="missing" visitor={VISITORS.loggedOut}>
      <NotFoundScreen homePath="/" />
    </ScreenFrame>
  );
}
