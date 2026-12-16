import { useEffect, useRef, useState } from 'react';
import { feedbackAPI } from '../../services/api';

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const aspects = ['Design', 'Geschwindigkeit', 'Bedienung', 'Übersichtlichkeit', 'Zuverlässigkeit', 'Gesamtzufriedenheit'];
const strengths: Record<string, string> = {
  Design: 'Das Design',
  Tempo: 'Die Geschwindigkeit',
  Module: 'Viele Schulportal-Module direkt in LANIS',
  'App-Installation': 'LANIS als App installieren',
  Bedienung: 'Die einfache Bedienung',
  Benachrichtigungen: 'Die Benachrichtigungen',
  Zusatzfunktionen: 'Zusätzliche Funktionen gegenüber dem Schulportal',
};
const none = 'Nichts davon';
const options = [
  'Zu lange Ladezeiten', 'Fehler und Abstürze', 'Fehlende Funktionen',
  'Unübersichtliche Oberfläche', 'Probleme bei der Anmeldung',
  'Unzuverlässige Benachrichtigungen', 'Sonstiges', none,
];
const headings = ['Wie gefällt dir LANIS?', 'Was gefällt dir an LANIS am besten?', 'Was können wir besser machen?'];

function RankItem({ id, rank }: { id: string; rank: number }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <button ref={setNodeRef} {...attributes} {...listeners}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative flex min-h-12 w-full touch-none cursor-grab items-center gap-3 rounded-xl border bg-white p-2 text-left text-sm font-medium dark:bg-surface-900 ${isDragging ? 'z-10 border-primary-500 shadow-lg' : ''}`}>
      <span className={`w-7 shrink-0 rounded-lg py-1 text-center font-semibold ${rank <= 3 ? 'bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-200' : 'bg-surface-100 dark:bg-surface-800'}`}>{rank}</span>
      {strengths[id]}<span aria-hidden className="ml-auto px-1 text-xl opacity-60">⠿</span>
    </button>
  );
}

export default function ExperienceSurvey({ token }: { token: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [due, setDue] = useState(false);
  const [step, setStep] = useState(0);
  const [ratings, setRatings] = useState(() => aspects.map(() => 0));
  const [ranking, setRanking] = useState(Object.keys(strengths));
  const [comment, setComment] = useState('');
  const [issues, setIssues] = useState<string[]>([]);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const check = () => {
      feedbackAPI.surveyDue(token).then(value => {
        if (active) setDue(value);
      }).catch(() => {}); // Keep LANIS usable offline.
    };
    check();
    window.addEventListener('online', check);
    return () => {
      active = false;
      window.removeEventListener('online', check);
    };
  }, [token]);

  useEffect(() => {
    if (!due) return;
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, [due]);

  useEffect(() => {
    if (due) title.current?.focus();
  }, [step, due]);

  async function advance() {
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const [design, speed, usability, clarity, reliability, satisfaction] = ratings;
      const success = await feedbackAPI.submitSurvey(token, {
        design, speed, usability, clarity, reliability, satisfaction, ranking, comment, issues,
      });
      if (success) setDue(false);
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  if (!due) return null;
  const ready = step === 0 ? ratings.every(Boolean) : step === 1 || issues.length > 0;
  return (
    <dialog ref={dialog} onCancel={event => event.preventDefault()} aria-labelledby="survey-heading"
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 text-sm text-surface-900 shadow-xl backdrop:bg-black/50 dark:bg-surface-900 dark:text-surface-100">
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 id="survey-heading" ref={title} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">{headings[step]}</h2>
        <span className="font-semibold opacity-60">{step + 1}/3</span>
      </header>
      <fieldset disabled={saving} className="min-w-0 space-y-3">
        {step === 0 && <>
          <p className="opacity-75">1 = sehr schlecht · 10 = ausgezeichnet</p>
          {aspects.map((label, index) => {
            const value = ratings[index];
            const rate = (score: number) => setRatings(old => old.map((v, i) => i === index ? score : v));
            return (
              <div key={label}>
                <label htmlFor={`score-${index}`} className="flex justify-between font-medium">
                  {label}<span className="font-semibold tabular-nums text-primary-700 dark:text-primary-300">{value || '–'}/10</span>
                </label>
                <input id={`score-${index}`} type="range" min={1} max={10} value={value || 1}
                  aria-valuetext={value ? `${value} von 10` : 'Noch nicht bewertet'}
                  className={`h-7 w-full cursor-pointer ${value ? 'accent-primary-600' : 'accent-surface-400'}`}
                  onChange={event => rate(event.currentTarget.valueAsNumber)}
                  onClick={event => rate(event.currentTarget.valueAsNumber)}
                  onKeyDown={event => { if (!value && ['Home', 'ArrowLeft', 'ArrowDown'].includes(event.key)) rate(1); }} />
              </div>
            );
          })}
        </>}
        {step === 1 && <>
          <p className="opacity-75">Ziehe deine Favoriten nach oben. Was dir am besten gefällt, kommt auf Platz 1.</p>
          <DndContext sensors={sensors} collisionDetection={closestCenter}
            accessibility={{ screenReaderInstructions: { draggable: 'Mit Leertaste auswählen, mit Pfeiltasten verschieben und mit Leertaste ablegen.' } }}
            onDragEnd={({ active, over }) => {
              if (over && active.id !== over.id) setRanking(order => arrayMove(order, order.indexOf(String(active.id)), order.indexOf(String(over.id))));
            }}>
            <SortableContext items={ranking} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">{ranking.map((id, i) => <RankItem key={id} id={id} rank={i + 1} />)}</div>
            </SortableContext>
          </DndContext>
        </>}
        {step === 2 && <>
          <h3 className="font-semibold">Was stört dich an LANIS?</h3>
          <p className="opacity-75">Mehrfachauswahl möglich.</p>
          <div className="flex flex-wrap gap-2">
            {options.map(option => (
              <button key={option} aria-pressed={issues.includes(option)}
                className="rounded-xl border px-3 py-2 aria-pressed:border-primary-500 aria-pressed:bg-primary-50 aria-pressed:text-primary-700 dark:aria-pressed:bg-primary-950 dark:aria-pressed:text-primary-200"
                onClick={() => setIssues(old => {
                  if (old.includes(option)) return old.filter(item => item !== option);
                  return option === none ? [none] : [...old.filter(item => item !== none), option];
                })}>{option}</button>
            ))}
          </div>
          <label htmlFor="survey-comment" className="block pt-2 font-semibold">Was möchtest du uns noch sagen? <span className="font-normal opacity-70">(optional)</span></label>
          <p className="opacity-75">Sei ruhig ehrlich! Uns interessiert besonders, was dir nicht gefällt.</p>
          <textarea id="survey-comment" className="input w-full" rows={4} maxLength={2000} value={comment}
            placeholder="Was nervt dich? Was fehlt dir? Was würdest du anders machen?" onChange={event => setComment(event.target.value)} />
        </>}
        {failed && <div role="alert" className="text-sm">Senden fehlgeschlagen. <button className="underline" onClick={() => setDue(false)}>Später versuchen</button></div>}
        <div className="flex justify-between gap-3 pt-2">
          {step > 0 && <button className="btn btn-secondary" onClick={() => { setFailed(false); setStep(step - 1); }}>Zurück</button>}
          <button disabled={!ready || saving} className="btn btn-primary ml-auto min-h-11 disabled:opacity-40" onClick={advance}>
            {saving ? 'Wird gesendet…' : step === 2 ? 'Absenden' : 'Weiter'}
          </button>
        </div>
      </fieldset>
    </dialog>
  );
}
