import { useState } from 'react';
import { ArrowTopRightOnSquareIcon, CalendarDaysIcon } from '@heroicons/react/24/outline';
import { QRCodeSVG } from 'qrcode.react';
import { googleGroupJoinUrl } from '../../utils/androidBeta';
import type { AndroidBetaState } from '../../services/api';

const progressKey = 'lanis_beta_guide_step';
const steps = [
  ['Google-Gruppe beitreten', 'Wähle dein Play-Store-Konto und tippe bei Google auf „Gruppe beitreten“. Komm danach hierher zurück.', 'Google-Gruppe öffnen', 'Gruppe beigetreten'],
  ['Test aktivieren', 'Öffne Google Play mit demselben Konto. Bestätige die Teilnahme am Test und komm hierher zurück.', 'Test öffnen', 'Test aktiviert'],
  ['LANIS installieren', 'Tippe im Play Store auf „Installieren“. Melde dich danach wie gewohnt bei LANIS an.', 'Zum Play Store'],
];

function readStep() {
  try { return Number(sessionStorage.getItem(progressKey)) || 0; } catch { return 0; }
}

export function BetaGuide({ state, desktop, track }: {
  state: AndroidBetaState;
  desktop: boolean;
  track: (action: string) => void;
}) {
  const [step, setStep] = useState(() => Math.max(0, Math.min(3, Math.trunc(readStep()))));
  function go(next: number) {
    setStep(next);
    try { sessionStorage.setItem(progressKey, String(next)); } catch { /* Continue in memory. */ }
  }
  const links = [googleGroupJoinUrl(state.group_url), state.join_url, 'https://play.google.com/store/apps/details?id=de.joancode.lanis'];
  const [heading, hint, label, confirm] = steps[step - 1] || [];
  return <div className="space-y-4">
    {step === 0 ? <>
      <div className="rounded-2xl bg-primary-50 p-5 dark:bg-primary-950" aria-hidden="true">
        <div className="mx-auto max-w-xs rounded-2xl bg-white p-4 shadow-sm dark:bg-surface-900">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary-700 dark:text-primary-300"><CalendarDaysIcon className="h-4 w-4" />Montag, 16. März<span className="ml-auto font-normal text-surface-500 dark:text-surface-400">Beispiel</span></div>
          <div className="mt-3 border-l-4 border-primary-500 pl-3">
            <div className="font-bold">Mathematik</div>
            <div className="text-sm tabular-nums text-surface-600 dark:text-surface-300">09:45 – 10:30 · Raum B 204</div>
          </div>
          <div className="mt-2 border-l-4 border-sky-500 pl-3">
            <div className="font-bold">Englisch</div>
            <div className="text-sm tabular-nums text-surface-600 dark:text-surface-300">10:35 – 11:20 · Raum A 112</div>
          </div>
        </div>
      </div>
      <h3 className="text-xl font-bold tracking-tight">Dein Stundenplan auf dem Homescreen</h3>
      <p className="text-sm text-surface-600 dark:text-surface-300">Sieh die nächste Stunde, den Raum und Änderungen direkt im Android-Widget.</p>
      {desktop && <div className="flex items-center gap-4 text-sm">
        <QRCodeSVG value={window.location.origin + '/?joinbeta'} size={112} marginSize={4} className="shrink-0 rounded-lg" title="Link zur Android-Beta" />
        Scanne den Code mit deinem Android-Handy, um dort weiterzumachen.
      </div>}
      <button className="btn btn-primary w-full" onClick={() => { track('start'); go(1); }}>Android-Beta ausprobieren</button>
    </> : <>
      <div className="flex gap-1.5" aria-hidden="true">{steps.map(([title], i) => <span key={title} className={`h-1.5 flex-1 rounded-full ${i < step ? 'bg-primary-500' : 'bg-surface-200 dark:bg-surface-700'}`} />)}</div>
      <div aria-live="polite">
        <p className="text-xs font-semibold text-primary-700 dark:text-primary-300">Schritt {step} von 3</p>
        <h3 className="mt-1 text-xl font-bold">{heading}</h3>
        <p className="mt-2 text-sm leading-6 text-surface-600 dark:text-surface-300">{hint}</p>
      </div>
      <a className="btn btn-primary flex w-full items-center justify-center gap-2" href={links[step - 1]} target="_blank" rel="noopener noreferrer" onClick={() => track(['group', 'test', 'store'][step - 1])}>{label}<ArrowTopRightOnSquareIcon className="h-4 w-4" /></a>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button className="btn btn-secondary" onClick={() => go(step - 1)}>Zurück</button>
        {confirm && <button className="btn btn-secondary" onClick={() => go(step + 1)}>{confirm} →</button>}
      </div>
      <details className="text-sm text-surface-600 dark:text-surface-300">
        <summary className="cursor-pointer font-medium">Es klappt nicht?</summary>
        <p className="mt-2">Prüfe, ob du in der Gruppe, beim Test und im Play Store dasselbe Google-Konto nutzt. Bei beaufsichtigten Konten kann Google den Beitritt einschränken.</p>
      </details>
    </>}
  </div>;
}
