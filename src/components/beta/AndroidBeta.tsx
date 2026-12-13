import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DevicePhoneMobileIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../../contexts/AuthContext';
import { androidBetaAPI, AndroidBetaState } from '../../services/api';
import { betaPrompt, isAndroidBrowser, googleGroupJoinUrl, hasPendingBetaJoin, consumeBetaJoin } from '../../utils/androidBeta';
import { BetaGuide } from './BetaGuide';
import { capture } from '../../analytics/client';

type Props = { manual?: boolean; explicitJoin?: boolean; timetable?: boolean; onClose?: () => void; children?: React.ReactNode };

export default function AndroidBeta({ manual = false, explicitJoin = false, timetable = false, onClose, children }: Props) {
  const { token } = useAuth();
  const [state, setState] = useState<AndroidBetaState | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const generation = useRef(0);
  const mutation = useRef(false);
  const locallyClosed = useRef(false);
  const sharedVisit = useRef(hasPendingBetaJoin());
  const native = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string } }).Capacitor;
  const eligible = isAndroidBrowser(navigator.userAgent, native);

  const isNative = native?.isNativePlatform?.() || native?.getPlatform?.() === 'android';
  const desktop = !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) && navigator.maxTouchPoints < 2;
  const enabled = !isNative && (eligible || manual || explicitJoin || (desktop && !timetable));
  const source = useRef('automatic');
  const track = (action: string) => void capture('android_beta', { source: source.current, action });

  const load = useCallback(async () => {
    if (!token || !enabled) return;
    const version = ++generation.current;
    try {
      const next = await androidBetaAPI.get(token);
      if (version === generation.current) { setState(next); setError(''); }
    } catch {
      if (version === generation.current) { setState(null); setError('Die Beta-Einstellungen konnten nicht geladen werden.'); }
    }
  }, [token, enabled]);

  useEffect(() => {
    if (open || !enabled) return;
    void load();
    const resume = () => { if (document.visibilityState === 'visible' && !mutation.current && !open) void load(); };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    return () => { generation.current++; document.removeEventListener('visibilitychange', resume); window.removeEventListener('focus', resume); };
  }, [load, open, enabled]);

  useEffect(() => {
    if (!enabled || !state?.available) { setOpen(false); return; }
    if ((!explicitJoin && (sharedVisit.current || hasPendingBetaJoin())) || (!eligible && !explicitJoin) || manual || timetable || open || busy || locallyClosed.current || (!explicitJoin && !betaPrompt(state))) return;
    const timer = window.setInterval(() => {
      const pwa = document.querySelector('pwa-install') as (HTMLElement & { isDialogHidden?: boolean; isInstallAvailable?: boolean }) | null;
      if ((pwa?.isInstallAvailable === true && pwa.isDialogHidden === false) || document.visibilityState !== 'visible' || document.documentElement.classList.contains('onboarding-active') || document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open], [aria-modal="true"]')) return;
      source.current = explicitJoin ? 'shared' : 'automatic';
      setOpen(true);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [manual, explicitJoin, enabled, eligible, state, open, timetable, busy]);

  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    const previous = document.activeElement as HTMLElement | null;
    node.showModal();
    track('view');
    if (explicitJoin) consumeBetaJoin();
    // Only recruitment cooldown is recorded, never group membership or Play enrollment.
    if (token && !manual && !explicitJoin) void androidBetaAPI.change(token, 'presented').catch(() => setError('Die Erinnerung konnte nicht gespeichert werden. Bitte versuche es erneut.'));
    return () => { node.close(); previous?.focus(); };
  }, [open, token, manual, explicitJoin]);

  function closeLocally() {
    locallyClosed.current = true;
    setOpen(false);
    onClose?.();
  }

  async function dismiss(action: 'dismiss' | 'later') {
    if (!token || mutation.current) return;
    track(action);
    mutation.current = true; generation.current++; setBusy(true); setError('');
    try { setState(await androidBetaAPI.change(token, action)); locallyClosed.current = true; setOpen(false); onClose?.(); }
    catch { setError('Die Erinnerung konnte nicht gespeichert werden. Bitte versuche es erneut.'); }
    finally { mutation.current = false; setBusy(false); }
  }

  if (!enabled) return <>{children}</>;
  const automatic = !manual && !explicitJoin;
  function close() {
    if (error || !automatic) closeLocally();
    else void dismiss('later');
  }
  const popup = open && state?.available ? <dialog ref={dialog} aria-labelledby="beta-dialog-title"
    onCancel={event => { event.preventDefault(); close(); }}
    className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-surface-200 bg-white p-5 text-surface-900 shadow-xl backdrop:bg-black/50 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-100 sm:p-6">
    <div className="mb-4 flex items-center gap-2">
      <DevicePhoneMobileIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />
      <h2 id="beta-dialog-title" className="text-sm font-semibold">LANIS für Android · Beta</h2>
      <button className="ml-auto rounded-lg p-2 hover:bg-surface-100 dark:hover:bg-surface-800" aria-label="Schließen" onClick={close} disabled={busy}><XMarkIcon className="h-5 w-5" /></button>
    </div>
    <BetaGuide state={state} desktop={desktop} track={track} />
    {error ? <div role="alert" className="mt-4 text-sm"><p>{error}</p><button className="btn btn-secondary mt-2" onClick={closeLocally}>Ohne Speichern schließen</button></div>
      : automatic && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm text-surface-600 dark:text-surface-300">
        <button className="py-2 font-semibold" disabled={busy} onClick={close}>Vielleicht später</button>
        <button className="py-2 text-xs underline underline-offset-4" disabled={busy} onClick={() => void dismiss('dismiss')}>Nicht mehr anzeigen</button>
      </div>}
  </dialog> : null;
  if (automatic) {
    if ((!state && !error && !timetable) || sharedVisit.current || hasPendingBetaJoin() || locallyClosed.current) return null;
    if (!state?.available || state.dismissed || (!state.invitation_due && !open)) return <>{children}</>;
    return <>
      <section className={`${open ? 'hidden' : 'flex'} mb-5 items-center gap-3 rounded-2xl border border-primary-200 bg-primary-50 p-4 dark:border-primary-800 dark:bg-primary-950`}>
        <DevicePhoneMobileIcon className="h-6 w-6 shrink-0 text-primary-700 dark:text-primary-300" />
        <div className="flex-1 text-sm">
          <h2 className="font-semibold">{timetable ? 'Dein Stundenplan als Widget' : 'LANIS für Android'}</h2>
          <p className="mt-1 text-surface-600 dark:text-surface-300">Nächste Stunde und Raum direkt auf dem Homescreen.</p>
          <button className="mt-2 font-semibold text-primary-700 dark:text-primary-300" onClick={() => { source.current = timetable ? 'timetable' : 'dashboard'; setOpen(true); }}>{desktop ? 'Android-Beta ansehen' : 'Beta ansehen →'}</button>
        </div>
        <button aria-label="In sieben Tagen erinnern" className="self-start p-2" disabled={busy} onClick={() => { source.current = timetable ? 'timetable' : 'dashboard'; void dismiss('later'); }}><XMarkIcon className="h-5 w-5" /></button>
      </section>
      {error && !open && <p role="alert">{error}</p>}
      {popup}
    </>;
  }
  if (!manual) return <>{popup}{explicitJoin && error && !open && <div role="alert" className="card mx-auto my-4 max-w-md"><p>{error}</p><button className="btn btn-secondary mt-3" onClick={() => void load()}>Erneut versuchen</button></div>}</>;
  return <>
    <section className="card" aria-labelledby="beta-help-title">
      <h3 id="beta-help-title" className="item-title">LANIS Android-App Beta</h3>
      <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">Stundenplan und Änderungen als Android-Widgets.</p>
      <button type="button" className="btn btn-secondary mt-4" disabled={!state?.available} onClick={() => { source.current = 'settings'; setError(''); setOpen(true); }}>Beta ansehen</button>
      {!state && !error && <p role="status" className="mt-2 text-sm text-surface-500">Wird geladen…</p>}
      {state && !state.available && <p className="mt-2 text-sm text-surface-500">Noch nicht verfügbar.</p>}
      {error && !open && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error} <button type="button" className="underline" onClick={() => void load()}>Erneut versuchen</button></p>}
    </section>
    {popup}
  </>;
}
