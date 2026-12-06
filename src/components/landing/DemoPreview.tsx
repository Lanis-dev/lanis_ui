import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CursorArrowRaysIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';

interface DemoPreviewProps {
  inline?: boolean;
  path?: `/demo/${string}`;
  label?: string;
}

const fadePreview = ({ currentTarget }: React.SyntheticEvent<HTMLIFrameElement>) => {
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    currentTarget.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }
};

const DemoPreview: React.FC<DemoPreviewProps> = ({ inline, path = '/demo/dashboard', label }) => {
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);

  useEffect(() => () => animationRef.current?.cancel(), []);

  const openDemo = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const card = cardRef.current;
    if (!card || typeof card.animate !== 'function' || event.defaultPrevented || event.button !== 0
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
      || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    event.preventDefault();
    if (animationRef.current) return;

    const { left, top, width, height } = card.getBoundingClientRect();
    Object.assign(card.style, {
      position: 'fixed',
      transform: 'translate(-50%, -50%)',
      zIndex: '60',
    });
    card.dataset.expanding = 'true';
    const animation = card.animate([
      {
        left: `${left + width / 2}px`,
        top: `${top + height / 2}px`,
        width: `${width}px`,
        height: `${height}px`,
      },
      {
        left: `${document.documentElement.clientWidth / 2}px`,
        top: '50dvh',
        width: `${document.documentElement.clientWidth}px`,
        height: '100dvh',
        borderRadius: '0',
      },
    ], { duration: 420, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)', fill: 'both' });
    animationRef.current = animation;
    animation.onfinish = () => navigate(path);
  };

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
      <div className={`${inline ? 'h-[clamp(16rem,45svh,25rem)] md:h-[500px]' : 'h-[440px] sm:h-[500px]'} lg:h-[590px]`}>
        <div ref={cardRef} className="group relative h-full w-full overflow-hidden rounded-2xl border border-black/[0.06] bg-[#f5f5f2] shadow-xl dark:border-white/[0.08] dark:bg-surface-900 sm:rounded-3xl">
          <iframe
            src={`${path}?preview=1${inline ? '&view=content' : ''}`}
            onLoad={inline ? fadePreview : undefined}
            title={label ? `Lanis-Demo – ${label}` : 'Lanis-Demo'}
            aria-hidden="true"
            tabIndex={-1}
            loading="lazy"
            // The school-page preview keeps the demo navigation and crops out its banner.
            style={inline ? {
              width: 'calc(100% / var(--demo-preview-scale))',
              height: 'calc(100% / var(--demo-preview-scale))',
              transform: 'scale(var(--demo-preview-scale))',
            } : { marginTop: -41, height: 'calc(100% + 41px)' }}
            className={clsx(
              'pointer-events-none w-full border-0 bg-white dark:bg-surface-950',
              inline && [
                'origin-top-left [--demo-preview-scale:0.70] min-[375px]:[--demo-preview-scale:0.74] min-[425px]:[--demo-preview-scale:0.78] sm:[--demo-preview-scale:0.82] md:[--demo-preview-scale:0.85]',
                'group-data-[expanding]:[--demo-preview-scale:1]',
                'motion-safe:transition-[width,height,transform] motion-safe:duration-[420ms] motion-safe:ease-[cubic-bezier(0.2,0.75,0.25,1)]',
              ],
            )}
          />
          <Link
            to={path}
            onClick={openDemo}
            aria-label={label ? `${label} in der Demo öffnen` : 'Lanis-Demo öffnen'}
            className="absolute inset-0 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary-600"
          >
            <span className={clsx(
              'absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-primary-600 px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_16px_rgb(var(--color-primary-500)/0.35)] transition-opacity group-data-[expanding]:opacity-0',
              inline && path === '/demo/dashboard' && 'max-sm:inset-auto max-sm:right-3 max-sm:top-3 max-sm:translate-x-0',
            )}>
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
