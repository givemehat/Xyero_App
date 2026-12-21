import { Component, Suspense, lazy, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

const LazyMeshGradient = lazy(() =>
  import('@paper-design/shaders-react').then((mod) => ({ default: mod.MeshGradient }))
);

function detectWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

class ShaderErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Gracefully fall back to CSS gradient if GPU/WebGL init fails
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Paper Shaders (`@paper-design/shaders-react`) selective WebGL backdrop.
 * Enforces every guard required for production:
 * - Lazy-loaded into `vendor-shaders` chunk (never blocks initial paint)
 * - WebGL capability probe + ErrorBoundary CSS fallback
 * - Respects `prefers-reduced-motion` and app Battery Saver (`disabled`)
 * - Pauses automatically when offscreen (`IntersectionObserver`) or tab hidden (`visibilitychange`)
 */
export function ShaderBackdrop({
  colors = ['#0B0E14', '#1E1B4B', '#4F46E5', '#0EA5E9'],
  speed = 0.18,
  distortion = 0.55,
  swirl = 0.35,
  opacity = 0.55,
  disabled = false,
  className = '',
}: {
  colors?: string[];
  speed?: number;
  distortion?: number;
  swirl?: number;
  opacity?: number;
  disabled?: boolean;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const hostRef = useRef<HTMLDivElement>(null);
  const [canWebGL, setCanWebGL] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    setCanWebGL(detectWebGL());
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => setTabVisible(document.visibilityState === 'visible');
    onVis();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const cssFallback = (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        background: `radial-gradient(120% 90% at 88% 15%, ${colors[2]}44 0%, transparent 55%), radial-gradient(90% 80% at 15% 85%, ${colors[3]}2E 0%, transparent 52%), linear-gradient(160deg, ${colors[0]} 0%, ${colors[1]} 100%)`,
      }}
    />
  );

  const shouldRenderShader = canWebGL && !reduced && !disabled;
  const activeSpeed = inView && tabVisible ? speed : 0;

  return (
    <div ref={hostRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {cssFallback}
      {shouldRenderShader && (
        <ShaderErrorBoundary fallback={null}>
          <Suspense fallback={null}>
            <div className="absolute inset-0 transition-opacity duration-500" style={{ opacity }}>
              <LazyMeshGradient
                colors={colors}
                speed={activeSpeed}
                distortion={distortion}
                swirl={swirl}
                style={{ width: '100%', height: '100%' }}
              />
            </div>
          </Suspense>
        </ShaderErrorBoundary>
      )}
    </div>
  );
}
