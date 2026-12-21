import { useEffect } from 'react';

/**
 * Tracks mobile virtual keyboard height via window.visualViewport
 * and writes `--kb-inset` to :root so sticky composers stay pinned
 * cleanly above iOS Safari and Android soft keyboards.
 * Degrades to a 0px no-op on desktop and browsers supporting native resizes-content.
 */
export function useVisualViewportInset(active = true) {
  useEffect(() => {
    const root = document.documentElement;
    if (!active || typeof window === 'undefined' || !window.visualViewport) {
      root.style.setProperty('--kb-inset', '0px');
      return;
    }

    const vv = window.visualViewport;
    let rafId = 0;

    const update = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const rawInset = window.innerHeight - vv.height - vv.offsetTop;
        const inset = rawInset > 40 ? Math.round(rawInset) : 0;
        root.style.setProperty('--kb-inset', `${inset}px`);
      });
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);

    return () => {
      cancelAnimationFrame(rafId);
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      root.style.setProperty('--kb-inset', '0px');
    };
  }, [active]);
}
