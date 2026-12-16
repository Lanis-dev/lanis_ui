import { useEffect, useState } from 'react';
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

  return <section className="card space-y-4 text-sm">
    <div className="flex items-center justify-between gap-4">
      <div><h2 className="section-title">Schulmodus</h2>
        <p className="mt-1 text-surface-500">„Nicht stören“ nach deinem Stundenplan. Entfallene Stunden zählen nicht.</p>
      </div>
      <SettingsSwitch label="Schulmodus" checked={config.enabled} disabled={busy || (!status.access && !config.enabled)}
        onChange={() => save({ enabled: !config.enabled })} />
    </div>
    {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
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
    <details className="group">
      <summary className="cursor-pointer py-2 font-medium">Zeiten und Pausen</summary>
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
    </details>
    <details>
      <summary className="cursor-pointer py-2 font-medium">Erlaubte Unterbrechungen und Anzeige</summary>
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
    </details>
    <p className="text-xs text-surface-500">Nur auf diesem Gerät · Zeiten in deutscher Ortszeit. Andere aktive Modi können weitere Einschränkungen festlegen.</p>
  </section>;
}
