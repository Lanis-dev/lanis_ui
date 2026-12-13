import { useState } from 'react';
import { ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline';
import timetableImage from '../../../android/app/src/main/res/drawable-nodpi/widget_today_preview.png';
import changesImage from '../../../android/app/src/main/res/drawable-nodpi/widget_changes_preview.png';
import { QRCodeSVG } from 'qrcode.react';
import { googleGroupJoinUrl } from '../../utils/androidBeta';
import type { AndroidBetaState } from '../../services/api';

const progressKey = 'lanis_beta_guide_step';
const steps = [
  ['Google-Gruppe beitreten', 'Wähle dein Play-Store-Konto und tippe bei Google auf „Gruppe beitreten“. Kehre anschließend hierher zurück.', 'Google-Gruppe öffnen', 'Gruppe beigetreten'],
  ['Test aktivieren', 'Bestätige die Teilnahme bei Google Play mit demselben Konto. Kehre dann hierher zurück.', 'Test öffnen', 'Test aktiviert'],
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
      <p className="text-sm text-surface-600 dark:text-surface-400">Mit der Android-Beta siehst du deinen Stundenplan und Änderungen direkt auf dem Homescreen.</p>
      <div className="grid grid-cols-2 items-start gap-3">
        <img src={timetableImage} width="528" height="720" alt="Stundenplan mit Uhrzeiten und Räumen" className="w-full" />
        <img src={changesImage} width="528" height="640" alt="Änderungen mit Raumwechsel und Unterrichtsausfall" className="w-full" />
      </div>
      {desktop && <div className="flex items-center gap-4 text-sm">
        <QRCodeSVG value={window.location.origin + '/?joinbeta'} size={112} marginSize={4} className="shrink-0 rounded-lg" title="Link zur Android-Beta" />
        Auf dem Handy fortfahren? Scanne den QR-Code.
      </div>}
      <button className="btn btn-primary w-full" onClick={() => { track('start'); go(1); }}>Beta ausprobieren</button>
    </> : <>
      <div aria-live="polite">
        <p className="text-xs text-surface-500 dark:text-surface-400">Schritt {step} von 3</p>
        <h3 className="mt-1 text-base font-semibold">{heading}</h3>
        <p className="mt-2 text-sm leading-6 text-surface-600 dark:text-surface-300">{hint}</p>
      </div>
      <a className="btn btn-primary flex w-full items-center justify-center gap-2" href={links[step - 1]} target="_blank" rel="noopener noreferrer" onClick={() => track(['group', 'test', 'store'][step - 1])}>{label}<ArrowTopRightOnSquareIcon className="h-4 w-4" /></a>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button className="py-2 text-sm text-surface-500 dark:text-surface-400" onClick={() => go(step - 1)}>Zurück</button>
        {confirm && <button className="py-2 text-sm font-medium text-primary-700 dark:text-primary-300" onClick={() => go(step + 1)}>{confirm}</button>}
      </div>
      <details className="text-sm text-surface-600 dark:text-surface-300">
        <summary className="cursor-pointer font-medium">Es klappt nicht?</summary>
        <p className="mt-2">Prüfe, ob du in der Gruppe, beim Test und im Play Store dasselbe Google-Konto nutzt. Bei beaufsichtigten Konten kann Google den Beitritt einschränken.</p>
      </details>
    </>}
  </div>;
}
