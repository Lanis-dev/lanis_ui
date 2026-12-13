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
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const generation = useRef(0);
  const [locallyClosed, setLocallyClosed] = useState(false);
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
    if (open || !enabled || (locallyClosed && !manual)) return;
    void load();
    const resume = () => { if (document.visibilityState === 'visible' && !open) void load(); };
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    return () => { generation.current++; document.removeEventListener('visibilitychange', resume); window.removeEventListener('focus', resume); };
  }, [load, open, enabled, locallyClosed, manual]);

  useEffect(() => {
    if (!enabled || !state?.available) { setOpen(false); return; }
    if ((!explicitJoin && (sharedVisit.current || hasPendingBetaJoin())) || (!eligible && !explicitJoin) || manual || timetable || open || locallyClosed || (!explicitJoin && !betaPrompt(state))) return;
    const timer = window.setInterval(() => {
      const pwa = document.querySelector('pwa-install') as (HTMLElement & { isDialogHidden?: boolean; isInstallAvailable?: boolean }) | null;
      if ((pwa?.isInstallAvailable === true && pwa.isDialogHidden === false) || document.visibilityState !== 'visible' || document.documentElement.classList.contains('onboarding-active') || document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open], [aria-modal="true"]')) return;
      source.current = explicitJoin ? 'shared' : 'automatic';
      setOpen(true);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [manual, explicitJoin, enabled, eligible, state, open, timetable, locallyClosed]);

  useEffect(() => {
    const node = dialog.current;
    if (!open || !node) return;
    const previous = document.activeElement as HTMLElement | null;
    node.showModal();
    node.querySelector<HTMLElement>('h2')?.focus();
    track('view');
    if (explicitJoin) consumeBetaJoin();
    // Only recruitment cooldown is recorded, never group membership or Play enrollment.
    if (token && !manual && !explicitJoin) void androidBetaAPI.change(token, 'presented').catch(() => { /* Retry on close. */ });
    return () => { node.close(); previous?.focus(); };
  }, [open, token, manual, explicitJoin]);

  if (!enabled) return <>{children}</>;

  function close() {
    if (!manual && !explicitJoin) {
      if (!open) source.current = timetable ? 'timetable' : 'dashboard';
      track('later');
      if (token) void androidBetaAPI.change(token, 'later').catch(() => { /* Keep closed locally when offline. */ });
    }
    setLocallyClosed(true);
    generation.current++;
    setOpen(false);
    onClose?.();
  }

  const popup = open && state?.available ? <dialog ref={dialog} aria-labelledby="beta-dialog-title"
    onCancel={event => { event.preventDefault(); close(); }}
    className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border border-surface-200 bg-white text-surface-900 shadow-soft-lg backdrop:bg-black/40 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-100 sm:inset-0 sm:m-auto sm:max-w-md sm:rounded-2xl">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-white px-5 pb-3 pt-4 dark:bg-surface-900 sm:px-6">
      <h2 id="beta-dialog-title" tabIndex={-1} className="text-lg font-semibold outline-none">LANIS für Android</h2>
      <button type="button" className="-mr-2 rounded-lg p-2 text-surface-400 hover:bg-surface-100 hover:text-surface-700 dark:hover:bg-surface-800 dark:hover:text-surface-200" aria-label="Schließen" onClick={close}><XMarkIcon className="h-5 w-5" /></button>
    </div>
    <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
      <BetaGuide state={state} desktop={desktop} track={track} />
    </div>
  </dialog> : null;
  if (!manual && !explicitJoin) {
    if ((!state && !error && !timetable) || sharedVisit.current || hasPendingBetaJoin() || locallyClosed) return null;
    if (!state?.available || state.dismissed || (!state.invitation_due && !open)) return <>{children}</>;
    return <>
      <section className={`${open ? 'hidden' : 'flex'} mb-5 items-center gap-3 rounded-xl border border-surface-200 bg-white p-4 dark:border-surface-700 dark:bg-surface-900`}>
        <DevicePhoneMobileIcon className="h-5 w-5 shrink-0 text-surface-500 dark:text-surface-400" />
        <div className="flex-1 text-sm">
          <h2 className="font-semibold">{timetable ? 'Dein Stundenplan als Widget' : 'LANIS für Android'}</h2>
          <p className="mt-1 text-surface-600 dark:text-surface-300">Stundenplan und Änderungen auf dem Homescreen.</p>
          <button className="mt-2 font-semibold text-primary-700 dark:text-primary-300" onClick={() => { source.current = timetable ? 'timetable' : 'dashboard'; setOpen(true); }}>{desktop ? 'Android-Beta ansehen' : 'Beta ansehen'}</button>
        </div>
        <button aria-label="Schließen" className="-mr-2 self-start rounded-lg p-2 text-surface-400 hover:bg-surface-100 dark:hover:bg-surface-800" onClick={close}><XMarkIcon className="h-5 w-5" /></button>
      </section>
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
