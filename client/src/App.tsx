import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { PlaceholderPage } from './PlaceholderPage.tsx';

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
      <Route path="*" element={<PlaceholderPage />} />
    </Routes>
  );
}
