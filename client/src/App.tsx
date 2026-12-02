import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Guard } from './Access.tsx';
import { AppLayout } from './AppLayout.tsx';
import { ConfirmEmailPage } from './pages/ConfirmEmailPage.tsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.tsx';
import { LogInPage } from './pages/LogInPage.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { ResetPasswordPage } from './pages/ResetPasswordPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { SignUpPage } from './pages/SignUpPage.tsx';
import { VerifyPage } from './pages/VerifyPage.tsx';
import { PlaceholderPage } from './PlaceholderPage.tsx';
import { LandingScreen } from './screens/LandingScreen.tsx';

const DesignShowcase = import.meta.env.DEV ? lazy(() => import('./design/DesignShowcase.tsx')) : null;

export function App() {
  return (
    <Routes>
      {DesignShowcase && (
        <Route
          path="/_design/*"
          element={
            <Suspense>
              <DesignShowcase />
            </Suspense>
          }
        />
      )}
      <Route element={<AppLayout />}>
        <Route element={<Guard access="public" />}>
          <Route path="/" element={<LandingScreen />} />
          <Route path="/login" element={<LogInPage />} />
          <Route path="/register" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route element={<Guard access="auth" />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route element={<Guard access="any" />}>
          <Route path="/confirm-email" element={<ConfirmEmailPage />} />
          <Route path="/verify" element={<VerifyPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
      </Route>
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
