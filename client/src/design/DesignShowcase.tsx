import { Link, Outlet, Route, Routes, useParams } from 'react-router';
import { ShellPage } from './components/ShellPage.tsx';
import { DesignIndex } from './DesignIndex.tsx';
import { COMPONENT_PAGES } from './pages.ts';

function DesignLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-content items-baseline gap-xs px-sm py-xs">
          <Link to="/_design" className="font-heading text-heading font-strong text-primary">
            matcha
          </Link>
          <p className="text-small text-text-muted">Design system</p>
        </div>
      </header>
      <main className="mx-auto w-full max-w-content flex-1 px-sm py-xl">
        <Outlet />
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-content px-sm py-md">
          <p className="text-small text-text-muted">Development only, never in the production bundle.</p>
        </div>
      </footer>
    </div>
  );
}

function ComponentRoute() {
  const { slug = '' } = useParams();
  const Page = COMPONENT_PAGES[slug];
  return Page ? <Page /> : <p>No showcase page here.</p>;
}

export default function DesignShowcase() {
  return (
    <Routes>
      <Route path="components/shell" element={<ShellPage />} />
      <Route element={<DesignLayout />}>
        <Route index element={<DesignIndex />} />
        <Route path="components/:slug" element={<ComponentRoute />} />
        <Route path="*" element={<p>No showcase page here.</p>} />
      </Route>
    </Routes>
  );
}
