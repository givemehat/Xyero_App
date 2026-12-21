import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/jetbrains-mono';
import { createRoot } from 'react-dom/client';
import { LazyMotion, MotionConfig, domMax } from 'motion/react';
import App from './App.tsx';
import './index.css';

// domMax enables GPU-composited layout/layoutId shared-element transitions
// across LiquidDock, desktop sidebar, SegmentedTabs, and filter chips.
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <LazyMotion features={domMax} strict>
      <App />
    </LazyMotion>
  </MotionConfig>
);
