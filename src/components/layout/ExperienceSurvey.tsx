import { useEffect, useRef, useState } from 'react';
import { feedbackAPI } from '../../services/api';

const aspects = ['Aussehen', 'Reaktionsgeschwindigkeit', 'Intuitive Bedienung'];
const strengths = [
  ['Module', 'Viele Schulportal-Module'],
  ['Design', 'Das Design'],
  ['Tempo', 'Die Geschwindigkeit'],
  ['App-Installation', 'LANIS als App installieren'],
];
const features = ['Stundenplan anpassen', 'Benachrichtigungen', 'App installieren', 'Schulmodus'];
const none = 'Keine davon';
const headings = ['Wie gefällt dir LANIS?', 'Was schätzt du am meisten?', 'Was stört dich an LANIS?', 'Was hättest du gern früher entdeckt?'];
const hints = [
  '1 = sehr schlecht · 5 = sehr gut',
  'Tippe alle vier in deiner Wunschreihenfolge an. Beginne mit deinem Favoriten. Erneutes Tippen entfernt den Platz.',
  'Was nervt dich, fehlt dir oder ist schwer zu finden?',
  'Welche Funktionen hast du noch nie genutzt, möchtest sie aber ausprobieren?',
];

function toggle(values: string[], value: string) {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value];
}

export default function ExperienceSurvey({ token }: { token: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [due, setDue] = useState(false);
  const [step, setStep] = useState(0);
  const [ratings, setRatings] = useState([0, 0, 0]);
  const [ranking, setRanking] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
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
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      const [design, speed, usability] = ratings;
      const success = await feedbackAPI.submitSurvey(token, {
        design, speed, usability, ranking, comment, interests: interests.filter(value => value !== none),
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
  const ready = [ratings.every(Boolean), ranking.length === 4, true, interests.length > 0][step];
  return (
    <dialog ref={dialog} onCancel={event => event.preventDefault()} aria-labelledby="survey-heading"
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 text-surface-900 shadow-xl backdrop:bg-black/50 dark:bg-surface-900 dark:text-surface-100">
      <div className="mb-3 text-sm font-medium">LANIS-Umfrage · {step + 1} von 4</div>
      <h2 id="survey-heading" ref={title} tabIndex={-1} className="text-xl font-semibold outline-none">{headings[step]}</h2>
      <p className="mb-4 mt-2 text-sm opacity-80">{hints[step]}</p>
      <fieldset disabled={saving} className="space-y-3">
        {step === 0 && aspects.map((label, index) => (
          <fieldset key={label}>
            <legend className="mb-1 text-sm font-medium">{label}</legend>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map(value => (
                <button key={value} aria-pressed={ratings[index] === value}
                  className={`btn min-h-11 flex-1 px-0 ${ratings[index] === value ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setRatings(ratings.map((old, i) => i === index ? value : old))}>{value}</button>
              ))}
            </div>
          </fieldset>
        ))}
        {step === 1 && strengths.map(([id, label]) => (
          <button key={id} className="btn btn-secondary flex min-h-11 w-full justify-start gap-3 text-left"
            aria-pressed={ranking.includes(id)} onClick={() => setRanking(toggle(ranking, id))}>
            <span className="w-6 font-bold">{ranking.includes(id) ? ranking.indexOf(id) + 1 : '–'}</span>{label}
          </button>
        ))}
        {step === 2 && <label className="block text-sm">Deine Kritik (optional)
          <textarea className="input mt-2 w-full" rows={5} maxLength={2000} value={comment}
            placeholder="Bitte keine Namen oder persönlichen Daten." onChange={event => setComment(event.target.value)} />
        </label>}
        {step === 3 && [...features, none].map(value => (
          <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-surface-300 px-3 dark:border-surface-700">
            <input type="checkbox" checked={interests.includes(value)} onChange={() =>
              setInterests(toggle(interests.filter(item => value === none ? item === none : item !== none), value))} />
            {value}
          </label>
        ))}
        {(step === 0 || step === 3) && <p className="text-xs opacity-80">Das LANIS-Team erhält deine Antworten mit deiner Konto-ID.</p>}
        {failed && <div role="alert" className="text-sm">Senden fehlgeschlagen. <button className="underline" onClick={() => setDue(false)}>Später versuchen</button></div>}
        <div className="flex justify-between gap-3 pt-2">
          {step > 0 && <button className="btn btn-secondary" onClick={() => { setFailed(false); setStep(step - 1); }}>Zurück</button>}
          <button disabled={!ready || saving} className="btn btn-primary ml-auto min-h-11 disabled:opacity-40" onClick={advance}>
            {saving ? 'Wird gesendet…' : step === 3 ? 'Absenden' : 'Weiter'}
          </button>
        </div>
      </fieldset>
    </dialog>
  );
}
