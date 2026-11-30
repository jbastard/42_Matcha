export function PlaceholderPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-content items-center px-sm py-xs">
          <p className="font-heading text-heading font-strong text-primary">matcha</p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-content flex-1 flex-col justify-center gap-xs px-sm py-2xl">
        <h1 className="text-title">Matcha is on its way</h1>
        <p className="max-w-prose text-lead text-text-muted">We're brewing something warm. Come back soon.</p>
      </main>
      <footer className="border-t border-border">
        <div className="mx-auto max-w-content px-sm py-md">
          <p className="text-small text-text-muted">Matcha, a 42 project</p>
        </div>
      </footer>
    </div>
  );
}
