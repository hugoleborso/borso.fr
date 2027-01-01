import './observability/error-reporting.setup';
import { keepLargeTextInItsBox } from '@borso/shared/fitted-text/fitted-text';
import { followPageSlide } from '@borso/shared/page-slide/page-slide';
import '@fontsource/major-mono-display/400.css';
import '@fontsource/space-mono/400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Galaxy } from './components/organisms/Galaxy';
import { isWebglOffered } from './warp/webgl-support.adapter';
import './styles/tokens.css';

keepLargeTextInItsBox();
followPageSlide();

const GALAXY_PARAMS = {
  starSpeed: 0.3,
  density: 2.2,
  hueShift: 205,
  speed: 1.2,
  glowIntensity: 0.25,
  saturation: 0.2,
  twinkleIntensity: 0.3,
  rotationSpeed: 0.1,
  repulsionStrength: 2,
  isMouseRepelling: true,
  isTransparent: false,
} as const;

const mountElement = document.getElementById('bg-canvas-wrap');
if (!mountElement) throw new Error('#bg-canvas-wrap not found');

const isReducedMotionPreferred = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const canDrawStars = isWebglOffered();
if (canDrawStars)
  createRoot(mountElement).render(
    <StrictMode>
      <Galaxy {...GALAXY_PARAMS} isAnimationPaused={isReducedMotionPreferred} />
    </StrictMode>,
  );
