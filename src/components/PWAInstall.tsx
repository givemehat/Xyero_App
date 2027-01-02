import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Laptop,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ActionButton } from './LiquidUI';

function InstallGuideModal({
  onClose,
  platform,
  isInstallable,
  installing,
  onInstall,
}: {
  onClose: () => void;
  platform: 'android' | 'ios' | 'desktop';
  isInstallable: boolean;
  installing: boolean;
  onInstall: () => Promise<void>;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install XYERO web app"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-t-[24px] border border-line-strong/40 bg-panel p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-ink">
              Install XYERO on {platform === 'android' ? 'Android' : platform === 'ios' ? 'iPhone / iPad' : 'PC & Mobile'}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Same web app, same account, same hubs across Android and PC — runs standalone with offline support.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close install instructions"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-subtle hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        {installing ? (
          <div role="status" aria-live="polite" className="mt-4 flex items-center gap-2.5 rounded-xl border border-action/35 bg-action/10 px-3.5 py-3 text-xs font-semibold text-brand">
            <Download className="size-4 animate-pulse" /> App launching soon… follow your browser&apos;s install prompt.
          </div>
        ) : isInstallable ? (
          <div className="mt-4">
            <ActionButton variant="primary" className="w-full" onClick={() => void onInstall()}>
              <Download className="size-4" /> Install now
            </ActionButton>
          </div>
        ) : null}

        <div className="mt-4 space-y-3 text-xs">
          <div className="rounded-xl border border-line bg-canvas/55 p-3.5">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Smartphone className="size-4 text-brand" /> Android (Chrome / Edge)
            </p>
            <p className="mt-1.5 leading-relaxed text-muted">
              Tap the <strong className="text-ink">menu (⋮)</strong> in the browser, then choose{' '}
              <strong className="text-ink">Install app</strong> or{' '}
              <strong className="text-ink">Add to Home screen</strong>. Launches full-screen like a native app.
            </p>
          </div>

          <div className="rounded-xl border border-line bg-canvas/55 p-3.5">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Laptop className="size-4 text-brand" /> PC / Desktop (Chrome / Edge)
            </p>
            <p className="mt-1.5 leading-relaxed text-muted">
              Click the <strong className="text-ink">Install icon</strong> in the address bar (or menu →{' '}
              <strong className="text-ink">Save and share → Install XYERO</strong>) to pin it to your taskbar or dock.
            </p>
          </div>

          {platform === 'ios' && (
            <div className="rounded-xl border border-brand/35 bg-action/10 p-3.5">
              <p className="flex items-center gap-2 font-semibold text-ink">
                <Share className="size-4 text-brand" /> iPhone / iPad (Safari)
              </p>
              <p className="mt-1.5 leading-relaxed text-muted">
                Tap <strong className="text-ink">Share</strong> in Safari&apos;s toolbar, then tap{' '}
                <strong className="text-ink">Add to Home Screen</strong>.
              </p>
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <ActionButton variant="secondary" size="sm" onClick={onClose}>
            Done
          </ActionButton>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact install button for top bar / sidebar. Automatically hides when already
 * running inside an installed standalone PWA window.
 */
export function PWAInstallButton({
  variant = 'sidebar',
  onInstalled,
}: {
  variant?: 'sidebar' | 'topbar';
  onInstalled?: () => void;
}) {
  const { isInstallable, isInstalled, installing, platform, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') onInstalled?.();
      return;
    }
    setGuideOpen(true);
  };

  return (
    <>
      {variant === 'sidebar' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
        >
          <Download className="size-[18px] text-brand" />
          <span>Install App</span>
          <span className="ml-auto font-mono text-[10px] text-muted">PC · Android</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Install XYERO web app"
          title="Install XYERO on Android or PC"
          className="grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink lg:hidden"
        >
          <Download className="size-[18px]" />
        </button>
      )}

      {guideOpen && (
        <InstallGuideModal
          platform={platform}
          isInstallable={isInstallable}
          installing={installing}
          onClose={() => setGuideOpen(false)}
          onInstall={async () => {
            const outcome = await install();
            if (outcome === 'accepted') {
              setGuideOpen(false);
              onInstalled?.();
            } else if (outcome === 'unavailable') {
              // Keep manual instructions visible; no error surfaced.
              setGuideOpen(true);
            }
          }}
        />
      )}
    </>
  );
}

/**
 * Rich unified Android & PC web app panel mounted inside Settings -> App & Devices.
 */
export function PWAInstallPanel({
  onInstalled,
}: {
  onInstalled?: () => void;
}) {
  const { isInstallable, isInstalled, installing, platform, isOnline, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  const triggerInstall = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'accepted') onInstalled?.();
      return;
    }
    setGuideOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-canvas/55 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <p className="font-display text-sm font-bold text-ink">
                Unified Web App (Android &amp; PC)
              </p>
              {isInstalled && (
                <span className="inline-flex items-center gap-1 rounded-md bg-mint/15 px-2 py-0.5 text-[11px] font-semibold text-mint">
                  <CheckCircle2 className="size-3" /> Installed
                </span>
              )}
            </div>
            <p className="text-xs leading-relaxed text-muted">
              One codebase powers both desktop browsers and the installable Android home-screen app.
              Routes like <span className="font-mono text-ink">/hub/hub-web</span>, hubs, projects, and chats open identically on phone and PC.
            </p>
          </div>
          {!isInstalled && (
            <ActionButton variant="primary" size="sm" onClick={() => void triggerInstall()}>
              <Download className="size-3.5" />
              {isInstallable ? 'Install now' : 'How to install'}
            </ActionButton>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-canvas/50 p-3.5">
          <p className="flex items-center gap-2 text-xs font-bold text-ink">
            <Smartphone className="size-4 text-brand" /> Android App Mode
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Full-screen standalone launch, adaptive maskable app icon, bottom dock with safe-area padding, and home-screen shortcuts to Hubs, Match, and Inbox.
          </p>
        </div>
        <div className="rounded-xl border border-line bg-canvas/50 p-3.5">
          <p className="flex items-center gap-2 text-xs font-bold text-ink">
            <Laptop className="size-4 text-brand" /> PC Desktop Mode
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            Dedicated desktop window pinned to your taskbar or dock, keyboard shortcuts (<span className="font-mono text-ink">⌘K</span>), multi-column shell, and instant deep links.
          </p>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="flex items-center gap-2.5 rounded-xl border border-line bg-canvas/45 px-3.5 py-2.5 text-xs">
          <RefreshCw className="size-4 shrink-0 text-mint" />
          <span className="text-muted">
            Updates automatically across <strong className="text-ink">Android &amp; PC</strong> — no Play Store wait.
          </span>
        </div>
        <div className="flex items-center gap-2.5 rounded-xl border border-line bg-canvas/45 px-3.5 py-2.5 text-xs">
          {isOnline ? (
            <CheckCircle2 className="size-4 shrink-0 text-mint" />
          ) : (
            <WifiOff className="size-4 shrink-0 text-warning" />
          )}
          <span className="text-muted">
            Status: <strong className="text-ink">{isOnline ? 'Online · Cached shell ready' : 'Offline · Using cached shell'}</strong>
          </span>
        </div>
      </div>

      {!isInstalled && (
        <div className="rounded-xl border border-line bg-canvas/45 p-3.5 text-xs text-muted">
          <p className="font-semibold text-ink">Quick install steps</p>
          <ul className="mt-2 list-disc space-y-1 pl-4 leading-relaxed">
            <li>
              <strong className="text-ink">Android Chrome / Edge:</strong> Menu (⋮) → <strong className="text-ink">Install app</strong> or <strong className="text-ink">Add to Home screen</strong>.
            </li>
            <li>
              <strong className="text-ink">Windows / macOS Chrome / Edge:</strong> Click the install icon in the address bar.
            </li>
            <li>
              <strong className="text-ink">iPhone / iPad Safari:</strong> Share button → <strong className="text-ink">Add to Home Screen</strong>.
            </li>
          </ul>
        </div>
      )}

      {guideOpen && (
        <InstallGuideModal
          platform={platform}
          isInstallable={isInstallable}
          installing={installing}
          onClose={() => setGuideOpen(false)}
          onInstall={async () => {
            const outcome = await install();
            if (outcome === 'accepted') {
              setGuideOpen(false);
              onInstalled?.();
            } else if (outcome === 'unavailable') {
              // Keep manual instructions visible; no error surfaced.
              setGuideOpen(true);
            }
          }}
        />
      )}
    </div>
  );
}
