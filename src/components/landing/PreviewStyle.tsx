import { CheckIcon, MoonIcon, SunIcon } from '@heroicons/react/24/outline';
import type { ReactNode } from 'react';
import type { ThemeColor, ThemeMode } from '../../types';
import { THEME_COLOR_HEX } from '../../utils/themeAssets';

export type PreviewStyle = { color: ThemeColor; mode: Exclude<ThemeMode, 'system'> };
export type PreviewControls = { appearance: PreviewStyle; onChange: (style: PreviewStyle) => void };

const colors = [
  ['Rubin', THEME_COLOR_HEX.ruby], ['Bernstein', THEME_COLOR_HEX.amber],
  ['Smaragd', THEME_COLOR_HEX.emerald], ['Cyan', THEME_COLOR_HEX.cyan],
  ['Saphir', THEME_COLOR_HEX.sapphire], ['Amethyst', THEME_COLOR_HEX.amethyst],
] as const;

const modes = [
  ['dark', 'Dunkel', MoonIcon],
  ['oled', 'OLED', null],
  ['light', 'Hell', SunIcon],
] as const;

export function PreviewStyleControls({ appearance, onChange, children }: PreviewControls & { children?: ReactNode }) {
  const vertical = Boolean(children);
  const group = vertical
    ? 'flex flex-col items-center rounded-full bg-white py-1 shadow-sm ring-1 ring-black/5 dark:bg-surface-900 dark:ring-white/10'
    : 'flex items-center justify-center';
  const button = 'grid place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500';
  return (
    <div className={vertical
      ? 'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 sm:gap-4 xl:-mx-16'
      : 'mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 md:justify-start'}>
      <div role="group" aria-label="Anzeigemodus" className={group}>
        {modes.map(([mode, label, Icon]) => (
          <button type="button" key={mode} title={label} aria-label={label} aria-pressed={appearance.mode === mode}
            onClick={() => onChange({ ...appearance, mode })}
            className={`${button} text-surface-500 hover:text-surface-900 aria-pressed:bg-surface-200 aria-pressed:text-surface-900 dark:text-surface-400 dark:hover:text-white dark:aria-pressed:bg-surface-700 dark:aria-pressed:text-white ${vertical ? 'h-10 w-9 sm:h-11 sm:w-11' : 'h-10 w-11'}`}>
            {Icon ? <Icon aria-hidden="true" className="h-5 w-5" /> : <span className="text-[10px] font-bold">OLED</span>}
          </button>
        ))}
      </div>
      {children}
      <div role="group" aria-label="Akzentfarbe" className={group}>
        {colors.map(([name, color]) => (
          <button type="button" key={name} title={name} aria-label={name} aria-pressed={appearance.color === color}
            onClick={() => onChange({ ...appearance, color })}
            className={`${button} ${vertical ? 'h-9 w-9 sm:h-11 sm:w-11' : 'h-10 w-9'}`}>
            <span style={{ backgroundColor: color }} className="grid h-5 w-5 place-items-center rounded-full sm:h-6 sm:w-6">
              {appearance.color === color && <CheckIcon aria-hidden="true" strokeWidth={3} className="h-4 w-4 text-white drop-shadow" />}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function StylePreviewFrame({ appearance, timetable = false }: { appearance: PreviewStyle; timetable?: boolean }) {
  return (
    <iframe
      src={`/demo/${timetable ? 'timetable' : 'dashboard'}?preview=1&view=content`}
      title={timetable ? 'Design-Vorschau im Stundenplan' : 'Design-Vorschau im Dashboard'}
      data-preview-color={appearance.color}
      data-preview-mode={appearance.mode}
      loading="lazy"
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none absolute inset-0 h-[160%] w-[160%] origin-top-left scale-[0.625] border-0"
    />
  );
}
