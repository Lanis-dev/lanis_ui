import { BellIcon, ChevronRightIcon, ClockIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useEffect, useRef, useState } from 'react';
import { App } from '@capacitor/app';
import { LanisNative, type SchoolConfig, type SchoolStatus } from '../../platform/native';
import SettingsSwitch from '../settings/SettingsSwitch';
import { Select, SelectOption } from '../ui/Select';

const defaults: SchoolConfig = {
  enabled: false, days: 127, before: 5, after: 0, gap: -1,
  calls: 3, messages: 4, repeat: true, alarms: true, media: false,
  reminders: false, events: false, popups: false, ambient: true,
};
const people = ['Alle', 'Kontakte', 'Favoriten', 'Niemand'].map((name, i) => [i + 1, name] as const);
const offsets = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120].map(n => [n, n ? `${n} Min.` : 'Pünktlich'] as const);
const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const time = new Intl.DateTimeFormat('de-DE', {
  weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin',
});

export default function SchoolModeSettings({ preview }: { preview: boolean }) {
  const [status, setStatus] = useState<SchoolStatus | null>(preview ? { access: true, exact: true, config: defaults } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (preview) return;
    let active = true;
    const load = () => LanisNative.schoolMode().then(value => {
      if (active) { setStatus(value); setError(''); }
    }).catch(() => { if (active) setError('Schulmodus konnte nicht geladen werden.'); });
    void load();
    const listener = App.addListener('appStateChange', event => { if (event.isActive) void load(); });
    return () => { active = false; void listener.then(handle => handle.remove()); };
  }, [preview]);

  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<'schedule' | 'interruptions' | null>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node || !panel) return;
    node.showModal();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.animate([{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }],
        { duration: 200, easing: 'ease-out' });
    }
    const back = (event: Event) => {
      if (!node.open || event.defaultPrevented) return;
      event.preventDefault();
      node.close();
    };
    window.addEventListener('lanis:back', back);
    return () => {
      window.removeEventListener('lanis:back', back);
      node.close();
    };
  }, [panel]);

  if (!status || status.unsupported) return error ? <p role="alert">{error}</p> : null;
  const config = { ...defaults, ...status.config };
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await action(); }
    catch { setError('Änderung fehlgeschlagen. Prüfe die Android-Berechtigungen und versuche es erneut.'); }
    finally { setBusy(false); }
  };
  const save = (patch: Partial<SchoolConfig>) => void run(async () => {
    const next = { ...config, ...patch };
    setStatus(preview ? { ...status, config: next } : await LanisNative.schoolMode({ config: next }));
  });
  const settings = (screen: 'access' | 'exact' | 'modes', label: string) =>
    <button type="button" className="btn btn-secondary" disabled={busy}
      onClick={() => void run(() => LanisNative.openSchoolSettings({ screen }))}>{label}</button>;
  const select = (key: 'before' | 'after' | 'gap' | 'calls' | 'messages', label: string,
    choices: ReadonlyArray<readonly [number, string]>) =>
    <label className="block min-w-0 font-medium">{label}
      <Select className="input mt-1.5 w-full" disabled={busy} value={String(config[key])}
        onValueChange={value => save({ [key]: Number(value) })}>
        {choices.map(([value, name]) => <SelectOption key={value} value={String(value)}>{name}</SelectOption>)}
      </Select>
    </label>;
  const toggle = (key: 'repeat' | 'alarms' | 'media' | 'events' | 'reminders' | 'popups' | 'ambient', label: string) =>
    <div className="flex items-center justify-between gap-3">
      {label}<SettingsSwitch label={label} checked={config[key]} disabled={busy} onChange={() => save({ [key]: !config[key] })} />
    </div>;

  const rows = [
    { id: 'schedule', title: 'Zeiten und Pausen', Icon: ClockIcon,
      summary: config.gap < 0 ? 'Gesamter Schultag' : config.gap === 0 ? 'Nur Unterricht' : `Pausen bis ${config.gap} Min.` },
    { id: 'interruptions', title: 'Unterbrechungen und Anzeige', Icon: BellIcon,
      summary: `Anrufe · ${people[config.calls - 1][1]}` },
  ] as const;

  return <section className="card space-y-4 text-sm">
    <div className="flex items-center justify-between gap-4">
      <div><h2 className="section-title">Schulmodus</h2>
        <p className="mt-1 text-surface-500">„Nicht stören“ nach deinem Stundenplan. Entfallene Stunden zählen nicht.</p>
      </div>
      <SettingsSwitch label="Schulmodus" checked={config.enabled} disabled={busy || (!status.access && !config.enabled)}
        onChange={() => save({ enabled: !config.enabled })} />
    </div>
    {!panel && error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
    {!status.access && <div className="space-y-2">
      <p>Erlaube LANIS in Android den Zugriff auf „Nicht stören“.</p>
      {settings('access', 'Zugriff einrichten')}
    </div>}
    {config.enabled && status.access && !preview && <>
      {status.missing ? <button className="btn btn-secondary" disabled={busy} onClick={() => save({ enabled: true })}>Gelöschten Schulmodus wiederherstellen</button>
        : status.disabled ? <div className="space-y-2"><p>Die Regel ist in Android deaktiviert.</p>{settings('modes', 'Toneinstellungen öffnen')}</div>
        : <p role="status" className="font-medium text-primary-700 dark:text-primary-300">
          {status.boundary ? `${status.scheduled ? 'Geplantes Ende' : 'Nächster Start'} · ${time.format(status.boundary)} Uhr` : 'Kein Unterricht im gespeicherten Zeitraum.'}
        </p>}
      {status.today && !status.missing && !status.disabled && <button type="button" className="btn btn-secondary" disabled={busy}
        onClick={() => save({ skipDate: config.skipDate === status.today ? undefined : status.today })}>
        {config.skipDate === status.today ? "Heute wieder aktivieren" : "Heute pausieren"}
      </button>}
      {!status.exact && <div className="space-y-2"><p>Android kann den Wechsel verzögern. Für pünktliche Wechsel erlaube „Wecker &amp; Erinnerungen“.</p>
        {settings('exact', 'Genaue Zeiten erlauben')}</div>}
    </>}
    <div className="-mx-2 divide-y divide-surface-200 dark:divide-surface-700">
      {rows.map(({ id, title, summary, Icon }) => (
        <button type="button" key={id} aria-haspopup="dialog" onClick={() => setPanel(id)}
          className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-surface-100 active:bg-surface-200 dark:hover:bg-surface-800 dark:active:bg-surface-700">
          <Icon aria-hidden className="h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
          <span className="flex-1 font-medium">{title}
            <span className="mt-0.5 block text-xs font-normal text-surface-500 dark:text-surface-400">{summary}</span>
          </span>
          <ChevronRightIcon aria-hidden className="h-4 w-4 shrink-0 text-surface-500" />
        </button>
      ))}
    </div>
    <dialog ref={dialog} aria-labelledby="school-panel-title" onClose={() => setPanel(null)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[88dvh] w-full max-w-lg overflow-hidden rounded-t-3xl bg-white p-0 text-sm text-surface-900 backdrop:bg-black/50 backdrop:backdrop-blur-sm dark:bg-surface-900 dark:text-surface-100 sm:inset-y-0 sm:my-auto sm:rounded-3xl">
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-surface-200 py-3 pl-5 pr-3 dark:border-surface-700">
          <h3 id="school-panel-title" className="section-title">{rows.find(row => row.id === panel)?.title}</h3>
          <button type="button" aria-label="Schließen" className="btn btn-ghost h-11 w-11 shrink-0 !p-0" onClick={() => dialog.current?.close()}>
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-6">
          {error && <p role="alert" className="mt-3 text-red-600 dark:text-red-400">{error}</p>}
          {panel === 'schedule' ? (
            <div className="mt-3 space-y-4">
              <div className="grid grid-cols-7 gap-1">{weekdays.map((day, i) => {
                const bit = 1 << i;
                const selected = !!(config.days & bit);
                return <button type="button" key={day} aria-pressed={selected} disabled={busy || config.days === bit}
                  onClick={() => save({ days: config.days ^ bit })}
                  className={`h-11 rounded-xl font-medium ${selected ? 'bg-primary-600 text-white' : 'bg-surface-100 dark:bg-surface-800'}`}>{day}</button>;
              })}</div>
              {select('gap', 'Pausen überbrücken', [[-1, 'Gesamter Schultag'], [0, 'Nur Unterricht'], [10, 'Bis 10 Minuten'], [20, 'Bis 20 Minuten'], [30, 'Bis 30 Minuten'], [45, 'Bis 45 Minuten'], [60, 'Bis 60 Minuten']])}
              <div className="grid gap-3 sm:grid-cols-2">
                {select('before', 'Früher starten', offsets)}
                {select('after', 'Später beenden', offsets)}
              </div>
              <p className="text-surface-500">Die zusätzlichen Minuten gelten für jeden Unterrichtsblock. Überschneiden sich zwei Blöcke, bleibt der Modus aktiv.</p>
            </div>
          ) : panel === 'interruptions' ? (
            <div className="mt-3 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">{select('calls', 'Anrufe', people)}{select('messages', 'Nachrichten', people)}</div>
              {toggle('repeat', 'Wiederholte Anrufe')}
              {toggle('alarms', 'Wecker')}
              {toggle('media', 'Medientöne')}
              {toggle('events', 'Kalendertermine')}
              {toggle('reminders', 'Erinnerungen')}
              {toggle('popups', 'Pop-ups anzeigen')}
              {toggle('ambient', 'Auf Always-on-Display anzeigen')}
            </div>
          ) : null}
        </div>
      </div>
    </dialog>
  </section>;
}
