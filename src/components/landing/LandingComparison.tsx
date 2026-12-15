import { PreviewStyleControls, StylePreviewFrame, type PreviewControls } from './PreviewStyle';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, ArrowsRightLeftIcon } from '@heroicons/react/24/outline';
import { useTheme } from '../../contexts/ThemeContext';
import './LandingComparison.css';

const demoPath = '/demo/dashboard';
const handleRadius = 22;
const release = import.meta.env.VITE_APP_RELEASE;
const imageVersion = release ? `?v=${encodeURIComponent(release)}` : '';

export default function LandingComparison({ appearance, onChange, customized }: PreviewControls & { customized: boolean }) {
  const { isDark } = useTheme();
  const dragOffset = useRef(0);
  const [split, setSplit] = useState(58);
  const lanisImage = isDark ? 'comparison-lanis-dark.webp' : 'comparison-lanis.webp';
  // The range thumb travels between centers inset by its radius.
  const handlePosition = `calc(${split}% + ${handleRadius * (1 - split / 50)}px)`;
  const isFullyRevealed = split === 0 || split === 100;
  const imageBoundary = isFullyRevealed ? `${split}%` : handlePosition;

  return (
    <div className="pt-7">
      <PreviewStyleControls appearance={appearance} onChange={style => {
        onChange(style);
        setSplit(100);
      }}>
        <figure className="relative">
          <figcaption className="absolute inset-x-0 bottom-full mb-2 flex justify-between text-sm font-medium">
            <span>Lanis</span>
            <span>Schulportal Hessen</span>
          </figcaption>
          <div
            className="relative min-h-56 aspect-[8/5] w-full overflow-hidden rounded-2xl bg-surface-100 ring-1 ring-surface-200 focus-within:ring-2 focus-within:ring-primary-500 dark:bg-surface-900 dark:ring-surface-800 dark:focus-within:ring-primary-400"
          >
            <img
              src={import.meta.env.DEV ? '/landing/sph-dashboard.png' : `/landing/comparison-schulportal.webp${imageVersion}`}
              alt="Dashboard im Schulportal Hessen"
              width={1280}
              height={800}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              draggable={false}
            />
            <div
              className="absolute inset-0 overflow-hidden bg-surface-50 dark:bg-surface-950"
              style={{ clipPath: `inset(0 calc(100% - ${imageBoundary}) 0 0)` }}
            >
              {customized ? <StylePreviewFrame appearance={appearance} /> : (
                <img
                  src={import.meta.env.DEV ? '/landing/lanis-dashboard.png' : `/landing/${lanisImage}${imageVersion}`}
                  alt=""
                  width={1280}
                  height={800}
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                  draggable={false}
                />
              )}
            </div>
            {!isFullyRevealed && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-sm" style={{ left: handlePosition }} />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-surface-200 bg-white text-surface-900 shadow-md"
              style={{ left: handlePosition }}
            >
              <ArrowsRightLeftIcon className="h-5 w-5" />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={split}
              aria-label="Schulportal Hessen und Lanis vergleichen"
              aria-valuetext={`${split} Prozent Lanis, ${100 - split} Prozent Schulportal Hessen`}
              onChange={event => setSplit(event.currentTarget.valueAsNumber)}
              onPointerDown={event => {
                if (event.button !== 0 || !event.isPrimary) return;
                event.preventDefault();
                const input = event.currentTarget;
                const { left, width } = input.getBoundingClientRect();
                dragOffset.current = event.clientX - left - handleRadius - (width - 2 * handleRadius) * split / 100;
                input.focus({ preventScroll: true });
                input.setPointerCapture(event.pointerId);
              }}
              onPointerMove={event => {
                if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
                const { left, width } = event.currentTarget.getBoundingClientRect();
                const trackWidth = width - 2 * handleRadius;
                if (trackWidth <= 0) return;
                const position = (event.clientX - left - handleRadius - dragOffset.current) / trackWidth;
                setSplit(Math.round(Math.min(1, Math.max(0, position)) * 100));
              }}
              className="landing-comparison-range pointer-events-none absolute inset-0 m-0 h-full w-full appearance-none touch-pan-y opacity-0"
            />
          </div>
        </figure>
      </PreviewStyleControls>
      <div className="mx-auto mt-5 flex max-w-xs flex-col items-center gap-1">
        <Link to="/login" className="btn btn-primary min-h-11 w-full gap-2">
          Anmelden
          <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
        </Link>
        <Link to={demoPath} className="inline-flex min-h-11 items-center text-sm font-medium text-surface-600 underline-offset-4 hover:underline dark:text-surface-300">
          Demo mit Beispieldaten
        </Link>
      </div>
    </div>
  );
}
