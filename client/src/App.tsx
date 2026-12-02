import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { Guard } from './Access.tsx';
import { AppLayout } from './AppLayout.tsx';
import { LogInPage } from './pages/LogInPage.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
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
        </Route>
        <Route element={<Guard access="auth" />}>
          <Route path="/onboarding" element={<OnboardingPage />} />
        </Route>
        <Route element={<Guard access="any" />}>
          <Route path="/verify" element={<VerifyPage />} />
        </Route>
      </Route>
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
