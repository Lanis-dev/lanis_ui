import { PlusIcon, CheckIcon, ComputerDesktopIcon, MoonIcon, SunIcon, DevicePhoneMobileIcon } from '@heroicons/react/24/outline';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ThemeColorPicker } from '../settings/ThemeColorPicker';
import { timetableDatesForMode } from '../../utils/timetableView';
import { themeColors } from '../settings/themeColors';
import { TimetableLayoutPreview, TimetableRangePreview } from '../settings/TimetablePreview';
import type { ThemeColor, ThemeMode, TimetableViewMode, TimetableLayoutMode } from '../../types';

const modes = [
  ['system', 'System', ComputerDesktopIcon],
  ['light', 'Hell', SunIcon],
  ['dark', 'Dunkel', MoonIcon],
  ['oled', 'OLED', DevicePhoneMobileIcon],
] as const;

function Choice({ name, checked, onChange, children, preview = false }: {
  name: string;
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
  preview?: boolean;
}) {
  return (
    <label className="relative min-w-0 cursor-pointer">
      <input type="radio" name={name} checked={checked} onChange={onChange} className="peer sr-only" />
      <span className={`segmented-control-option h-full gap-2 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-surface-600 dark:peer-focus-visible:outline-surface-300 peer-checked:border-primary-500 peer-checked:bg-primary-50 peer-checked:text-primary-800 dark:peer-checked:bg-primary-950/40 dark:peer-checked:text-primary-200 ${preview ? 'settings-preview-option px-1 py-2 text-center sm:px-3' : 'px-2 py-3'}`}>
        {children}
      </span>
      {checked && <CheckIcon aria-hidden="true" className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-primary-700 p-0.5 text-white" />}
    </label>
  );
}

export function AppearanceChoices({ customColor, onCustomColor, mode, color, onMode, onColor }: {
  customColor: ThemeColor | null;
  onCustomColor: (color: ThemeColor) => void;
  mode: ThemeMode;
  color: ThemeColor;
  onMode: (mode: ThemeMode) => void;
  onColor: (color: ThemeColor) => void;
}) {
  const preset = themeColors.find(item => item.hex === color);
  const colors = customColor && !themeColors.some(item => item.hex === customColor)
    ? [...themeColors, { label: 'Eigene Farbe', hex: customColor }] : themeColors;
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ThemeColor | null>(null);
  useEffect(() => {
    if (!dialog.current) return;
    const picker = dialog.current;
    picker.showModal();
    const back = (event: Event) => {
      event.preventDefault();
      picker.close();
    };
    window.addEventListener('lanis:back', back);
    return () => window.removeEventListener('lanis:back', back);
  }, [draft !== null]);

  return (
    <>
      <fieldset>
        <legend className="label">Darstellung</legend>
        <div className="segmented-control mt-2 grid-cols-2">
          {modes.map(([value, label, Icon]) => (
            <Choice key={value} name="appearance" checked={mode === value} onChange={() => onMode(value)}>
              <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />{label}
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="label">Akzentfarbe <span className="ml-1 font-normal text-surface-600 dark:text-surface-400">{preset?.label ?? color}</span></legend>
        <div className="mt-1 flex flex-wrap gap-1">
          {colors.map(({ hex, label }) => (
            <label key={hex} title={label} className="grid h-11 w-11 cursor-pointer place-items-center">
              <input type="radio" name="accent" aria-label={label} checked={color === hex} onChange={() => onColor(hex)} className="peer sr-only" />
              <span style={{ backgroundColor: hex }} className="grid h-8 w-8 place-items-center rounded-full border border-black/10 peer-checked:ring-2 peer-checked:ring-surface-800 peer-checked:ring-offset-2 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[5px] peer-focus-visible:outline-surface-600 dark:peer-focus-visible:outline-surface-300 dark:ring-offset-surface-900 dark:peer-checked:ring-surface-100">
                {color === hex && <CheckIcon aria-hidden="true" className="h-4 w-4 rounded-full bg-white p-0.5 text-surface-900" />}
              </span>
            </label>
          ))}
          <button type="button" aria-haspopup="dialog" onClick={() => setDraft(customColor ?? color)}
            className="flex min-h-11 items-center gap-1.5 rounded-full px-1.5 text-sm font-medium hover:bg-surface-100 dark:hover:bg-surface-800">
            <PlusIcon aria-hidden="true" className="h-8 w-8 rounded-full border border-dashed border-surface-400 p-1.5" />
            Eigene Farbe
          </button>
        </div>
      </fieldset>
      {draft && (
        <dialog ref={dialog} aria-labelledby="accent-title" onClose={() => setDraft(null)}
          className="card w-[calc(100%-2rem)] max-w-md p-0 text-surface-900 backdrop:bg-surface-950/50 dark:text-surface-100 dark:backdrop:bg-black/70">
          <form method="dialog" className="p-4 sm:p-6" onSubmit={() => {
            onCustomColor(draft);
            onColor(draft);
          }}>
            <h2 id="accent-title" className="item-title">Eigene Akzentfarbe</h2>
            <ThemeColorPicker id="onboarding-accent" value={draft} onChange={setDraft} />
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => dialog.current?.close()}>Abbrechen</button>
              <button type="submit" className="btn btn-primary">Übernehmen</button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}

// On Mondays and weekends both ranges start on Monday. Use a midweek example.
const exampleWednesday = new Date(2026, 0, 14, 12);

export function TimetableChoices({ range, layout, onRange, onLayout }: {
  range: TimetableViewMode;
  layout: TimetableLayoutMode;
  onRange: (range: TimetableViewMode) => void;
  onLayout: (layout: TimetableLayoutMode) => void;
}) {
  const days = timetableDatesForMode(range, exampleWednesday)
    .map(day => day.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', ''));
  return (
    <>
      <fieldset>
        <legend className="label">Zeitraum</legend>
        <div className="segmented-control mt-2 grid-cols-2">
          {([['rolling', 'Nächste 7 Tage'], ['week', 'Schulwoche']] as const).map(([value, label]) => (
            <Choice key={value} name="range" checked={range === value} onChange={() => onRange(value)} preview>
              <TimetableRangePreview mode={value} today={exampleWednesday} />{label}
              <span className="sr-only">{value === 'rolling' ? 'Ab heute, ohne Wochenenden' : 'Montag bis Freitag'}</span>
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="label">Darstellung</legend>
        <div className="segmented-control mt-2 grid-cols-2">
          {([['cards', 'Karten'], ['compact', 'Kompakt']] as const).map(([value, label]) => (
            <Choice key={value} name="layout" checked={layout === value} onChange={() => onLayout(value)} preview>
              <TimetableLayoutPreview mode={value} days={days} />{label}
            </Choice>
          ))}
        </div>
      </fieldset>
    </>
  );
}
