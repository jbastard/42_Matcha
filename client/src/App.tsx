import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { SignUpPage } from './pages/SignUpPage.tsx';
import { VerifyPage } from './pages/VerifyPage.tsx';
import { PlaceholderPage } from './PlaceholderPage.tsx';
import { PublicLayout } from './PublicLayout.tsx';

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
      <Route element={<PublicLayout />}>
        <Route path="/register" element={<SignUpPage />} />
        <Route path="/verify" element={<VerifyPage />} />
      </Route>
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
