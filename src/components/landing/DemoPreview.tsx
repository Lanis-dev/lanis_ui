import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CursorArrowRaysIcon } from '@heroicons/react/24/outline';

type Phase = 'idle' | 'start' | 'grow';

interface DemoPreviewProps {
  inline?: boolean;
  compact?: boolean;
  path?: `/demo/${string}`;
  label?: string;
}

const DemoPreview: React.FC<DemoPreviewProps> = ({ inline, compact, path = '/demo/dashboard', label }) => {
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [rect, setRect] = useState<DOMRect | null>(null);

  const open = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !cardRef.current) return;
    event.preventDefault();
    if (phase !== 'idle') return;
    setRect(cardRef.current.getBoundingClientRect());
    setPhase('start');
  };

  useEffect(() => {
    if (phase !== 'start') return;
    let nextFrame = 0;
    const frame = requestAnimationFrame(() => { nextFrame = requestAnimationFrame(() => setPhase('grow')); });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(nextFrame);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'grow') return;
    const t = window.setTimeout(() => navigate(path), 480);
    return () => window.clearTimeout(t);
  }, [phase, navigate, path]);

  const expanding = phase !== 'idle' && rect;
  const style: React.CSSProperties = expanding
    ? phase === 'start'
      ? { position: 'fixed', top: rect.top, left: rect.left, width: rect.width, height: rect.height, zIndex: 60 }
      : { position: 'fixed', top: 0, left: 0, width: '100vw', height: '100dvh', zIndex: 60, borderRadius: 0 }
    : {};

  return (
    <section aria-label="Lanis-Demo" className={inline ? undefined : 'mx-auto max-w-6xl px-6 pb-20 md:pb-24'}>
      {!inline && (
        <div className="mb-6 text-center">
          <h2 className="mb-2 text-2xl font-bold tracking-tight md:text-3xl">Lanis ausprobieren</h2>
          <p className="text-sm text-surface-600 dark:text-surface-400">
            Öffne die Demo mit Beispieldaten. Du brauchst kein Konto.
          </p>
        </div>
      )}
      {/* Placeholder keeps the layout stable while the card is fixed to the viewport */}
      <div className={`h-[440px] sm:h-[500px] ${compact ? '' : 'lg:h-[590px]'}`}>
        <div
          ref={cardRef}
          style={style}
          className={`relative overflow-hidden rounded-3xl bg-[#f5f5f2] dark:bg-surface-900 border border-black/[0.06] dark:border-white/[0.08] shadow-xl ${expanding ? 'transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]' : 'h-full w-full'}`}
        >
          <iframe
            src={`${path}?preview=1`}
            title={label ? `Lanis-Demo – ${label}` : 'Lanis-Demo'}
            aria-hidden="true"
            tabIndex={-1}
            loading="lazy"
            // Shifted up so the demo's own 40px "Interaktive Vorschau" bar is cropped out of view
            style={{ marginTop: -41, height: 'calc(100% + 41px)' }}
            className="pointer-events-none w-full border-0 bg-white dark:bg-surface-950"
          />
          <Link
            to={path}
            onClick={open}
            aria-label={label ? `${label} in der Demo öffnen` : 'Lanis-Demo öffnen'}
            className="absolute inset-0 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary-600"
          >
            <span className={`absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-primary-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_16px_rgb(var(--color-primary-500)/0.35)] transition-opacity duration-300 ${expanding ? 'opacity-0' : 'opacity-100'}`}>
              <CursorArrowRaysIcon className="h-4 w-4" />
              Demo öffnen
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default DemoPreview;
