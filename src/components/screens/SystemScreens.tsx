import { useEffect, useState } from 'react';
import { Compass, Home, Search, WifiOff } from 'lucide-react';
import { ActionButton } from '../LiquidUI';

export function NotFoundScreen({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  return (
    <div className="mx-auto flex max-w-[540px] flex-col items-center gap-5 rounded-2xl border border-line bg-panel px-6 py-16 text-center">
      <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-brand">
        404 · Not Found
      </p>
      <h1 className="font-display text-3xl font-bold tracking-tight text-ink">
        Page doesn&apos;t exist
      </h1>
      <p className="text-sm text-muted">
        We couldn&apos;t find <span className="font-mono text-ink">{pathname}</span>. The project PID
        may have been removed or moved.
      </p>
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        <ActionButton variant="primary" size="sm" onClick={() => onNavigate('/')}>
          <Home className="size-4" /> Home feed
        </ActionButton>
        <ActionButton variant="secondary" size="sm" onClick={() => onNavigate('/search')}>
          <Search className="size-4" /> Search
        </ActionButton>
        <ActionButton variant="secondary" size="sm" onClick={() => onNavigate('/explore')}>
          <Compass className="size-4" /> Explore
        </ActionButton>
      </div>
    </div>
  );
}

export function OfflineBanner() {
  const [offline, setOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => setOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 border-b border-warning/35 bg-warning/15 px-4 py-2 text-xs font-medium text-warning"
    >
      <WifiOff className="size-3.5 shrink-0" />
      <span>You&apos;re offline — changes save locally and will sync when reconnected.</span>
    </div>
  );
}
