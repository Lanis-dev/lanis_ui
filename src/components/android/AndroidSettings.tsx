import SchoolModeSettings from "./SchoolModeSettings";
import { Select, SelectOption } from '../ui/Select';
import { useEffect, useState } from 'react';
import { App } from '@capacitor/app';
import { toggleLessonProgress } from '../../platform/lessonProgress';
import { ArrowUpIcon, ArrowDownIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { ANDROID_TAB_IDS, DEFAULT_ANDROID_TABS, useAndroidTabLabels, useAndroidTabs } from '../../platform/androidNavigation';
import { getSidebarLabel } from '../../utils/sidebarNavigation';
import { isAndroid, LanisNative, type DeviceStatus } from '../../platform/native';
import SettingsSwitch from '../settings/SettingsSwitch';
import AppLockSettings from './AppLockSettings';

export default function AndroidSettings() {
  const [tabs, setTabs] = useAndroidTabs();
  const [showLabels, setShowLabels] = useAndroidTabLabels();
  const nativeAvailable = isAndroid && !window.location.pathname.startsWith('/demo');
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    if (nativeAvailable) setStatus(await LanisNative.getStatus());
  };
  useEffect(() => {
    if (!nativeAvailable) return;
    let active = true;
    const refresh = () => { void LanisNative.getStatus().then(device => { if (active) setStatus(device); }).catch(() => {}); };
    void LanisNative.getStatus().then(device => { if (active) setStatus(device); }).catch(() => {
      if (active) setError('Einstellungen konnten nicht geladen werden.');
    });
    const listener = App.addListener('appStateChange', ({ isActive }) => { if (isActive) refresh(); });
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); void listener.then(handle => handle.remove()); };
  }, [nativeAvailable]);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Die Aktion konnte nicht abgeschlossen werden.');
    } finally {
      setBusy(false);
    }
  };

  return <div className="space-y-6">
    <section id="navigation" className="card scroll-mt-6">
      <h2 className="text-base font-semibold">Navigationsleiste</h2>
      <p className="mt-1 text-sm text-surface-500">Wähle deine Verknüpfungen und ihre Reihenfolge.</p>
      <div className="mt-4 flex items-center justify-between gap-4">
        <p className="text-sm font-medium">Beschriftungen anzeigen</p>
        <SettingsSwitch label="Beschriftungen anzeigen" checked={showLabels} onChange={() => setShowLabels(!showLabels)} />
      </div>
      <div className="mt-5 space-y-3">{tabs.map((tab, index) => <div key={tab} className="flex items-center gap-1.5">
        <label className="min-w-0 flex-1"><span className="sr-only">Verknüpfung {index + 1}</span>
          <Select className="input w-full min-w-0" value={tab} onValueChange={value => {
            const next = [...tabs];
            const existing = next.indexOf(value);
            if (existing >= 0) next[existing] = tab;
            next[index] = value;
            setTabs(next);
          }}>{ANDROID_TAB_IDS.map(id => <SelectOption key={id} value={id}>{getSidebarLabel(id)}</SelectOption>)}</Select>
        </label>
        <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-surface-500 hover:bg-surface-100 disabled:opacity-25 dark:hover:bg-surface-800" disabled={index === 0} aria-label={`${getSidebarLabel(tab)} nach oben verschieben`} onClick={() => { const next = [...tabs]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setTabs(next); }}><ArrowUpIcon className="h-4 w-4" /></button>
        <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-surface-500 hover:bg-surface-100 disabled:opacity-25 dark:hover:bg-surface-800" disabled={index === tabs.length - 1} aria-label={`${getSidebarLabel(tab)} nach unten verschieben`} onClick={() => { const next = [...tabs]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; setTabs(next); }}><ArrowDownIcon className="h-4 w-4" /></button>
        <button type="button" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-surface-500 hover:bg-surface-100 dark:hover:bg-surface-800" aria-label={`${getSidebarLabel(tab)} entfernen`} onClick={() => setTabs(tabs.filter(id => id !== tab))}><XMarkIcon className="h-4 w-4" /></button>
      </div>)}</div>
      {tabs.length < ANDROID_TAB_IDS.length && <label className="mt-4 block text-sm font-medium">Verknüpfung hinzufügen<Select className="input mt-1.5" value="" onValueChange={value => { if (value) setTabs([...tabs, value]); }}><SelectOption value="" disabled>Bereich auswählen …</SelectOption>{ANDROID_TAB_IDS.filter(id => !tabs.includes(id)).map(id => <SelectOption key={id} value={id}>{getSidebarLabel(id)}</SelectOption>)}</Select></label>}
      {!tabs.length && <p role="status" className="mt-3 text-sm text-surface-500">Leiste ausgeblendet. Alle Bereiche findest du im Menü.</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-surface-500">Auf diesem Gerät gespeichert.</p><button type="button" className="btn btn-secondary shrink-0" onClick={() => {
        setTabs(DEFAULT_ANDROID_TABS);
        setShowLabels(true);
      }}>Zurücksetzen</button></div>
    </section>
    {!nativeAvailable && <p role="status" className="rounded-2xl border border-primary-200 bg-primary-50 p-4 text-sm text-primary-900 dark:border-primary-800 dark:bg-primary-950 dark:text-primary-200">Vorschau · Geräteeinstellungen sind in der Android-App verfügbar.</p>}
    {error && <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error}<button className="ml-2 underline" disabled={busy} onClick={() => void run(load)}>Erneut versuchen</button></div>}
    <SchoolModeSettings preview={!nativeAvailable} />
    {nativeAvailable && <AppLockSettings />}
    {nativeAvailable && status?.lessonProgressSupported && <section className="card">
      <h2 className="section-title">Unterrichtsfortschritt</h2>
      <div className="mt-4 flex items-center justify-between gap-4">
        <div><p className="text-sm font-medium">Unterricht anzeigen</p><p className="mt-1 text-sm text-surface-500">Verbleibende Unterrichtszeit als Live-Update.</p></div>
        <SettingsSwitch label="Unterricht als Live-Update anzeigen" checked={status.glyphLessonsEnabled} disabled={busy} onChange={() => void run(async () => {
          setStatus(await toggleLessonProgress(LanisNative));
        })} />
      </div>
      {status.glyphSupported && <button type="button" className="btn btn-secondary mt-4" disabled={busy} onClick={() => void run(async () => { await LanisNative.openGlyphSettings(); })}>Glyph-Einstellungen öffnen</button>}
      {status.glyphLessonsEnabled && <div className="mt-4 space-y-4 border-t border-surface-200 pt-4 dark:border-surface-700">
        <div className="flex items-center justify-between gap-4"><div><p className="text-sm font-medium">Pausen anzeigen</p><p className="mt-1 text-sm text-surface-500">Auch Pausen und Freistunden zwischen zwei Unterrichtsstunden anzeigen.</p></div>
          <SettingsSwitch label="Pausen als Live-Update anzeigen" checked={status.glyphBreaksEnabled} disabled={busy} onChange={() => void run(async () => { setStatus(await LanisNative.setLessonProgress({ enabled: true, breaks: !status.glyphBreaksEnabled })); })} />
        </div>
        {!status.notificationsAllowed && <button className="btn btn-secondary" disabled={busy} onClick={() => void run(async () => { await LanisNative.openNotificationSettings(); })}>Benachrichtigungen in Android erlauben</button>}
        {status.notificationsAllowed && !status.glyphPromotionAllowed && <button className="btn btn-secondary" disabled={busy} onClick={() => void run(async () => { await LanisNative.openProgressSettings(); })}>Live-Updates in Android erlauben</button>}
        <div className="flex items-center justify-between gap-4"><p className="text-sm font-medium">Nur kurz vor Ende anzeigen</p>
          <SettingsSwitch label="Live-Update erst vor Ende anzeigen" checked={status.glyphBeforeEndMinutes > 0} disabled={busy} onChange={() => void run(async () => { setStatus(await LanisNative.setLessonProgress({ enabled: true, breaks: status.glyphBreaksEnabled, beforeEndMinutes: status.glyphBeforeEndMinutes > 0 ? 0 : 5 })); })} />
        </div>
        {status.glyphBeforeEndMinutes > 0 && <label className="label block">Minuten vor Ende
          <Select aria-label="Fortschritt vor Stundenende" className="input mt-2" disabled={busy} value={status.glyphBeforeEndMinutes} onValueChange={value => { const minutes = Number(value); void run(async () => { setStatus(await LanisNative.setLessonProgress({ enabled: true, breaks: status.glyphBreaksEnabled, beforeEndMinutes: minutes })); }); }}>
            {Array.from({ length: 60 }, (_, i) => i + 1).map(minutes => <SelectOption key={minutes} value={minutes}>{minutes} {minutes === 1 ? 'Minute' : 'Minuten'}</SelectOption>)}
          </Select>
        </label>}
        <p className="text-xs text-surface-500">Android kann Aktualisierungen im Energiesparmodus verzögern.</p>
      </div>}
    </section>}


  </div>;
}
