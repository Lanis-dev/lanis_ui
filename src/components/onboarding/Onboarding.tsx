import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeftIcon, ArrowRightIcon, BellAlertIcon, CalendarDaysIcon, CheckIcon } from '@heroicons/react/24/outline';
import { capture } from '../../analytics/client';
import { useAuth } from '../../contexts/AuthContext';
import { usePreferences, CURRENT_ONBOARDING_VERSION } from '../../contexts/PreferencesContext';
import { useTheme } from '../../contexts/ThemeContext';
import type { OnboardingStep } from '../../types';
import { setupReturnPath } from '../../utils/setupNavigation';
import { agentReturnPath } from '../../utils/agentBackend';
import { contrastingTextColour } from '../../utils/timetableColours';
import SEO from '../seo/SEO';
import AppIcon from '../AppIcon';
import NotificationStep from './NotificationStep';
import { AppearanceChoices, TimetableChoices } from './Choices';
import { usePushNotifications, type NotificationTopics } from '../settings/NotificationSettings';

const steps = [
  { id: 'appearance', label: 'Aussehen' },
  { id: 'timetable', label: 'Stundenplan' },
  { id: 'notifications', label: 'Benachrichtigungen' },
] as const;

function resumeStepIndex(step: OnboardingStep) {
  if (step === 'welcome' || step === 'appearance') return 0;
  if (step === 'dashboard' || step === 'timetable') return 1;
  // Legacy homework and guide checkpoints also resume at notification setup.
  return 2;
}

export default function Onboarding() {
  const { isLoading } = usePreferences();
  useEffect(() => {
    document.documentElement.classList.add('onboarding-active');
    return () => document.documentElement.classList.remove('onboarding-active');
  }, []);

  if (isLoading) {
    return <div role="status" className="grid min-h-[100dvh] place-items-center bg-surface-50 text-sm dark:bg-surface-950 dark:text-surface-200">Einstellungen werden geladen …</div>;
  }
  return <Setup />;
}

function Setup() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.returnTo ?? location.state?.messagesReturnTo;
  const destination = setupReturnPath(returnTo)
    || (typeof returnTo === 'string' && returnTo.startsWith('/settings/agents?') && agentReturnPath(returnTo))
    || '/dashboard';
  const { user } = useAuth();
  const { preferences, updatePreferences, syncError } = usePreferences();
  const { setThemeColor, setThemeMode, themeColor, themeMode } = useTheme();
  // Reopening setup must never make the next login depend on finishing it again.
  const [replay] = useState(() => preferences.onboarding.version >= CURRENT_ONBOARDING_VERSION
    && ['completed', 'skipped'].includes(preferences.onboarding.status));
  const [stepIndex, setStepIndex] = useState(() => preferences.onboarding.status === 'in_progress'
    ? resumeStepIndex(preferences.onboarding.last_step) : 0);
  const [mode, setMode] = useState(preferences.appearance.theme_mode);
  const [initialColor] = useState(preferences.appearance.theme_color);
  const [color, setColor] = useState(initialColor);
  const [range, setRange] = useState(preferences.timetable.view_mode);
  const [layout, setLayout] = useState(preferences.timetable.layout_mode);
  const savedAppearance = useRef(preferences.appearance);
  const step = steps[stepIndex].id;
  const finalStep = step === 'notifications';
  const push = usePushNotifications(finalStep);
  const [draft, setDraft] = useState<NotificationTopics | null>(null);
  const selection = draft ?? {
    messages_enabled: push.prefs?.enabled ? push.prefs.messages_enabled : true,
    vertretungsplan_enabled: push.prefs?.enabled ? push.prefs.vertretungsplan_enabled : true,
  };
  const hasSelection = selection.messages_enabled || selection.vertretungsplan_enabled;
  const unchanged = push.deviceSubscribed && selection.messages_enabled === push.prefs?.messages_enabled
    && selection.vertretungsplan_enabled === push.prefs?.vertretungsplan_enabled;
  const canActivate = push.configured && !push.loading && !push.permissionsBlocked
    && hasSelection && !unchanged;

  useEffect(() => {
    if (themeMode !== mode) setThemeMode(mode);
    if (themeColor !== color) setThemeColor(color);
  }, [setThemeColor, setThemeMode, color, mode, themeColor, themeMode]);

  useEffect(() => () => {
    setThemeMode(savedAppearance.current.theme_mode);
    setThemeColor(savedAppearance.current.theme_color);
  }, [setThemeColor, setThemeMode]);

  const heading = useRef<HTMLHeadingElement>(null);
  const trackedStep = useRef<string>();
  useEffect(() => {
    if (trackedStep.current === step) return;
    trackedStep.current = step;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    void capture('onboarding_step_viewed', { step });
  }, [step]);

  function moveTo(index: number) {
    const forward = index > stepIndex;
    const next = steps[index].id;
    if (forward) void capture('onboarding_step_completed', { step });
    const appearance = { theme_mode: mode, theme_color: color };
    if (forward && step === 'appearance') savedAppearance.current = { ...savedAppearance.current, ...appearance };
    if (!forward && replay) {
      setStepIndex(index);
      return;
    }
    void updatePreferences({
      ...(forward && step === 'appearance' && { appearance }),
      ...(forward && step === 'timetable' && { timetable: { view_mode: range, layout_mode: layout } }),
      ...(!replay && { onboarding: {
        version: CURRENT_ONBOARDING_VERSION, status: 'in_progress',
        last_step: next === 'notifications' ? 'complete' : next,
      } }),
    });
    setStepIndex(index);
  }

  useEffect(() => {
    const back = (event: Event) => {
      if (event.defaultPrevented || stepIndex === 0) return;
      event.preventDefault();
      if (!push.busy) moveTo(stepIndex - 1);
    };
    window.addEventListener('lanis:back', back);
    return () => window.removeEventListener('lanis:back', back);
  });

  function finish() {
    if (finalStep) {
      void capture('onboarding_step_completed', { step });
      void capture('onboarding_completed');
    } else {
      void capture('onboarding_skipped', { step });
    }
    if (!replay || finalStep) void updatePreferences({
      onboarding: { version: CURRENT_ONBOARDING_VERSION, status: finalStep ? 'completed' : 'skipped', last_step: 'complete' },
    });
    if (replay && destination === '/settings/help' && window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate(destination, { replace: true });
    }
  }

  async function activateNotifications() {
    if (await push.activate(selection)) finish();
  }

  const name = user?.vorname || user?.firstname || user?.username;
  const title = step === 'appearance' ? (name ? `Hallo, ${name}!` : 'Willkommen bei Lanis!')
    : step === 'timetable' ? 'Dein Stundenplan' : 'Was ist dir wichtig?';
  const description = step === 'appearance' ? 'Wähle deinen Look. Du kannst ihn später in den Einstellungen ändern.'
    : step === 'timetable' ? 'Ab heute oder von Montag bis Freitag?'
    : !push.supported || push.permissionsBlocked || (!push.loading && !push.configured)
      ? 'Du kannst Benachrichtigungen später in den Einstellungen einrichten.'
    : push.deviceSubscribed ? 'Benachrichtigungen sind auf diesem Gerät aktiv. Deine Themen gelten auf allen Geräten.'
    : push.prefs?.enabled ? 'Aktiviere Push auf diesem Gerät. Deine Themen gelten auf allen Geräten.'
    : 'Lanis kann dich auch dann informieren, wenn die App geschlossen ist.';

  return (
    <div className="relative min-h-[100dvh] bg-surface-50 text-surface-900 dark:bg-surface-950 dark:text-surface-100">
      <SEO title={`${steps[stepIndex].label} – Lanis einrichten`} description="Passe Lanis an deinen Schulalltag an." path="/onboarding" noindex />
      <div className="onboarding-ambient pointer-events-none fixed inset-0" />
      <main data-light-accent={contrastingTextColour(color) !== '#ffffff'} className="relative mx-auto flex min-h-[100dvh] max-w-6xl flex-col px-4 py-4 sm:px-8 sm:py-8">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-xl font-bold tracking-tight">
            <AppIcon alt="" className="h-10 w-10 rounded-xl shadow-soft" />Lanis
          </div>
          {!finalStep && <button type="button" onClick={finish} className="btn btn-ghost min-h-11">{replay ? 'Schließen' : 'Überspringen'}</button>}
        </header>
        <div className="my-auto grid items-center gap-4 py-4 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-10 md:py-12 lg:gap-20">
          <section className="min-w-0">
            <ol aria-label="Fortschritt" className="mb-4 flex max-w-sm gap-2 md:mb-8">
              {steps.map(({ id, label }, index) => (
                <li key={id} aria-current={index === stepIndex ? 'step' : undefined} className={`h-1.5 flex-1 rounded-full ${index <= stepIndex ? 'bg-primary-600 dark:bg-primary-300' : 'bg-surface-200 dark:bg-surface-800'}`}>
                  <span className="sr-only">{label}</span>
                </li>
              ))}
            </ol>
            <p className="flex items-center gap-2 text-xs min-[360px]:text-sm font-semibold text-primary-700 dark:text-primary-300">
              {finalStep && <BellAlertIcon className="h-5 w-5" />}
              {step === 'timetable' && <CalendarDaysIcon className="h-5 w-5" />}
              Schritt {stepIndex + 1} von {steps.length} · {steps[stepIndex].label}
            </p>
            <h1 key={step} ref={heading} tabIndex={-1} className="mt-2 text-2xl min-[360px]:text-3xl font-bold tracking-tight outline-none [overflow-wrap:anywhere] md:text-4xl lg:text-5xl">
              <span className="sr-only">Schritt {stepIndex + 1} von {steps.length}. </span>{title}
            </h1>
            <p className="mt-2 max-w-md text-sm leading-5 text-surface-600 dark:text-surface-300 md:text-base md:leading-7">{description}</p>
            {step === 'appearance' && (
              <div aria-hidden="true" className="mt-6 hidden max-w-sm items-center gap-4 rounded-2xl border border-surface-200 bg-white p-4 dark:border-surface-800 dark:bg-surface-900 md:flex">
                <span className="rounded-xl bg-primary-100 px-3 py-2 font-semibold tabular-nums text-primary-800 dark:bg-primary-950 dark:text-primary-200">08:00</span>
                <span className="border-l-4 border-primary-500 pl-3 font-semibold">Mathematik<span className="block text-sm font-normal text-surface-500 dark:text-surface-400">Raum 204 · Vorschau</span></span>
              </div>
            )}
          </section>
          <div className="card min-w-0 p-3 min-[360px]:p-4 sm:p-6">
            {step === 'appearance' && <AppearanceChoices initialColor={initialColor} mode={mode} color={color} onMode={setMode} onColor={setColor} />}
            {step === 'timetable' && <TimetableChoices range={range} layout={layout} onRange={setRange} onLayout={setLayout} />}
            {finalStep && (
              <>
                <NotificationStep push={push} selection={selection} onChange={setDraft} disabled={push.busy || push.loading} />
                {push.configured && !push.permissionsBlocked && !push.loading && !push.error && (
                  <p className="mt-4 text-sm text-surface-600 dark:text-surface-400" role="status">
                    {!hasSelection ? 'Keine Themen ausgewählt. Deine bisherigen Einstellungen bleiben erhalten.'
                      : push.deviceSubscribed ? 'Du kannst deine Auswahl später ändern.' : 'Dein Gerät kann dich beim Aktivieren um Erlaubnis bitten.'}
                  </p>
                )}
              </>
            )}
            {syncError && <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">{syncError}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-surface-200 pt-3 dark:border-surface-800">
              {stepIndex > 0 && (
                <button type="button" onClick={() => moveTo(stepIndex - 1)} className="btn btn-ghost min-h-11 gap-1 px-2" disabled={push.busy}>
                  <ArrowLeftIcon className="h-4 w-4" />Zurück
                </button>
              )}
              {finalStep ? (
                <>
                  {canActivate && <button type="button" onClick={finish} disabled={push.busy} className="btn btn-ghost min-h-11 px-2">{push.deviceSubscribed ? 'Ohne Änderung' : 'Jetzt nicht'}</button>}
                  {canActivate ? (
                    <button type="button" className="btn btn-primary min-h-11 w-full" disabled={push.busy} onClick={activateNotifications}>
                      {push.busy ? 'Bitte warten …' : push.deviceSubscribed ? 'Auswahl speichern' : 'Push aktivieren'}
                    </button>
                  ) : (
                    <button type="button" className={`btn min-h-11 gap-2 ${push.loading ? 'btn-ghost' : 'btn-primary'}`} disabled={push.busy} onClick={finish}>
                      {push.loading ? 'Jetzt nicht' : 'Fertig'} <CheckIcon className="h-4 w-4" />
                    </button>
                  )}
                </>
              ) : (
                <button type="button" className={`btn btn-primary min-h-11 gap-2 ${stepIndex === 0 ? 'w-full' : 'px-6'}`} onClick={() => moveTo(stepIndex + 1)}>
                  {stepIndex === 0 ? 'Zum Stundenplan' : 'Weiter'} <ArrowRightIcon className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
