import { createContext, useContext, useEffect, useState } from 'react';
import { CalendarDaysIcon, ArrowsRightLeftIcon, PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { LanisNative, type WidgetKind } from '../../platform/native';
import { capture } from '../../analytics/client';

export const WidgetFeedback = createContext<((opener: HTMLButtonElement) => void) | null>(null);
const hiddenKey = 'lanis_widget_tip_hidden';
const options = [
  { kind: 'today', title: 'Stundenplan', note: 'Fächer, Räume und Uhrzeiten', Icon: CalendarDaysIcon },
  { kind: 'changes', title: 'Änderungen', note: 'Ausfälle und Vertretungen', Icon: ArrowsRightLeftIcon },
] as const;

export default function WidgetGuide({ welcome = false }: { welcome?: boolean }) {
  const feedback = useContext(WidgetFeedback);
  const [hidden, setHidden] = useState(() => {
    try { return welcome && localStorage.getItem(hiddenKey) === '1'; } catch { return false; }
  });
  const [expanded, setExpanded] = useState(!welcome);
  const [pending, setPending] = useState(false);
  const [manual, setManual] = useState(false);
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    if (welcome) void capture('android_dashboard_ready');
  }, [welcome]);

  function hide() {
    setHidden(true);
    try { localStorage.setItem(hiddenKey, '1'); } catch { /* Hide for this visit. */ }
  }

  async function add(kind: WidgetKind) {
    setPending(true);
    setRequested(false);
    try {
      const result = await LanisNative.pinWidget({ kind });
      setManual(!result.requested);
      setRequested(result.requested);
    } catch { setManual(true); }
    finally { setPending(false); }
  }

  if (hidden) return null;
  return <section className="card mb-6" aria-labelledby="widget-guide-title">
    <div className="flex items-start gap-3">
      <span className="rounded-xl bg-primary-50 p-2.5 text-primary-700 dark:bg-primary-950 dark:text-primary-300"><CalendarDaysIcon className="h-6 w-6" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-semibold" id="widget-guide-title">Widgets für deinen Homescreen</h2>
        <p className="mt-1 text-sm text-surface-600 dark:text-surface-300">Sieh deinen Schultag, ohne LANIS zu öffnen.</p>
      </div>
      {welcome && <button className="p-2" aria-label="Widget-Tipp ausblenden" onClick={hide}><XMarkIcon className="h-5 w-5" /></button>}
    </div>
    {!expanded ? <button className="btn btn-primary mt-4 w-full" onClick={() => setExpanded(true)}>Widget auswählen</button> : <>
      <div className="mt-4 divide-y rounded-xl border">
        {options.map(({ kind, title, note, Icon }) => <button key={kind} disabled={pending || manual}
          className="flex w-full items-center gap-3 p-3 text-left hover:bg-surface-50 disabled:opacity-70 dark:hover:bg-surface-800"
          aria-label={title + ' hinzufügen'} onClick={() => void add(kind)}>
          <Icon className="h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
          <span className="flex-1 text-sm"><strong className="block font-semibold">{title}</strong><span className="text-xs text-surface-600 dark:text-surface-300">{note}</span></span>
          {!manual && <PlusIcon className="h-5 w-5 shrink-0" />}
        </button>)}
      </div>
      <div role="status" className="mt-3 text-sm text-surface-600 dark:text-surface-300">
        {manual ? 'Halte eine freie Stelle auf dem Homescreen gedrückt. Wähle „Widgets“, dann „LANIS“ und ziehe das Widget auf den Homescreen.'
          : requested ? 'Bestätige die Anfrage auf deinem Homescreen.' : 'Mit aktiver App-Sperre bleiben Unterrichtsdetails verborgen.'}
      </div>
      {feedback && <button className="mt-4 text-sm font-semibold text-primary-700 dark:text-primary-300" onClick={event => feedback(event.currentTarget)}>Feedback geben</button>}
    </>}
  </section>;
}
