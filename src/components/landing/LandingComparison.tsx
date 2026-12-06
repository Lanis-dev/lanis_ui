import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowsRightLeftIcon } from '@heroicons/react/24/outline';
import LandingImage from './LandingImage';
import './LandingComparison.css';

const dashboardWidth = 1680;
const dashboardHeight = 1050;
const demoBannerHeight = 41;
const handleRadius = 22;

export default function LandingComparison() {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragOffset = useRef(0);
  const [scale, setScale] = useState(0);
  const [split, setSplit] = useState(58);
  const [liveReady, setLiveReady] = useState(false);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const fitDashboard = () => setScale(panel.clientWidth / dashboardWidth);
    fitDashboard();
    const observer = new ResizeObserver(fitDashboard);
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  return (
    <figure>
      <figcaption className="mb-2 flex justify-between gap-4 text-sm font-medium">
        <span>Lanis</span>
        <span>Schulportal Hessen</span>
      </figcaption>
      <div
        ref={panelRef}
        className="relative aspect-[8/5] overflow-hidden rounded-2xl bg-surface-100 ring-1 ring-surface-200 focus-within:ring-2 focus-within:ring-primary-500 dark:bg-surface-900 dark:ring-surface-800 dark:focus-within:ring-primary-400"
      >
        <LandingImage
          src="/landing/sph-dashboard.png"
          alt="Dashboard im Schulportal Hessen"
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />
        <Link
          to="/demo/dashboard"
          aria-label="Lanis-Demo öffnen"
          tabIndex={split === 0 ? -1 : undefined}
          className="absolute inset-0 overflow-hidden bg-surface-50 dark:bg-surface-950"
          style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
        >
          <LandingImage
            src="/landing/lanis-dashboard.png"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
          {scale > 0 && (
            <iframe
              src="/demo/dashboard?preview=1&view=compare"
              title="Live-Vorschau des Lanis-Dashboards"
              tabIndex={-1}
              aria-hidden="true"
              loading="lazy"
              onLoad={() => setLiveReady(true)}
              className="pointer-events-none absolute left-0 top-0 origin-top-left border-0 motion-safe:transition-opacity"
              style={{
                width: dashboardWidth,
                height: dashboardHeight + demoBannerHeight,
                opacity: liveReady ? 1 : 0,
                transform: `translateY(${-demoBannerHeight * scale}px) scale(${scale})`,
              }}
            />
          )}
        </Link>
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-sm" style={{ left: `${split}%` }} />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-surface-200 bg-white text-surface-900 shadow-md"
          style={{ left: `calc(${split}% + ${handleRadius * (1 - split / 50)}px)` }}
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
  );
}
