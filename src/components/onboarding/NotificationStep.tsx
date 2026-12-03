import { ArrowLeftIcon, CalendarDaysIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline';
import { useState } from 'react';
import { isAndroid } from '../../platform/native';
import { usePushNotifications, type NotificationTopics } from '../settings/NotificationSettings';

const topics = [
  { key: 'messages_enabled', title: 'Neue Nachrichten', description: 'Aus dem Schulportal', icon: ChatBubbleLeftIcon },
  { key: 'vertretungsplan_enabled', title: 'Vertretungsplan', description: 'Änderungen für deine Klasse', icon: CalendarDaysIcon },
] as const;

export default function NotificationStep({ onBack, onFinish }: { onBack: () => void; onFinish: () => void }) {
  const {
    prefs, supported, configured, permissionsBlocked, deviceSubscribed, loading, busy, error,
    activate, openPermissionSettings, retry,
  } = usePushNotifications();
  const [draft, setDraft] = useState<NotificationTopics | null>(null);
  const selection = draft ?? {
    messages_enabled: prefs?.enabled ? prefs.messages_enabled : true,
    vertretungsplan_enabled: prefs?.enabled ? prefs.vertretungsplan_enabled : true,
  };
  const ready = configured && !loading && !busy && !permissionsBlocked;

  const confirm = async () => {
    if (await activate(selection)) onFinish();
  };

  return (
    <div className="mx-auto w-full max-w-md">
      <button type="button" className="btn btn-ghost -ml-3 mb-4 px-3" disabled={busy} onClick={onBack}>
        <ArrowLeftIcon className="mr-2 h-4 w-4" aria-hidden="true" />
        Zurück
      </button>
      <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Worüber möchtest du Bescheid bekommen?</h1>

      <fieldset aria-label="Benachrichtigungsarten" disabled={!ready} className="mt-5 divide-y divide-surface-200 overflow-hidden rounded-xl border border-surface-200 bg-white dark:divide-surface-800 dark:border-surface-800 dark:bg-surface-900">
        {topics.map(({ key, title, description, icon: Icon }) => (
          <label key={key} className="flex items-center gap-3 p-3.5 has-[:enabled]:cursor-pointer has-[:focus-visible]:bg-primary-50 dark:has-[:focus-visible]:bg-primary-950">
            <Icon className="h-5 w-5 shrink-0 text-primary-700 dark:text-primary-300" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{title}</span>
              <span className="block text-sm text-surface-500 dark:text-surface-400">{description}</span>
            </span>
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-primary-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
              checked={selection[key]}
              onChange={event => setDraft({ ...selection, [key]: event.target.checked })}
            />
          </label>
        ))}
      </fieldset>

      <div className="mt-3 space-y-2 text-sm text-surface-600 dark:text-surface-400" aria-live="polite">
        {loading && <p>Benachrichtigungen werden geladen …</p>}
        {!loading && !supported && <p>Push-Benachrichtigungen sind in diesem Browser nicht verfügbar.</p>}
        {!loading && prefs && !configured && <p>Push-Benachrichtigungen sind derzeit nicht verfügbar.</p>}
        {ready && !deviceSubscribed && <p>Beim Aktivieren fragt dein Gerät nach deiner Erlaubnis.</p>}
        {permissionsBlocked && (
          <>
            <p>{isAndroid ? 'Erlaube Benachrichtigungen in den Android-Einstellungen.' : 'Erlaube Benachrichtigungen in den Website-Einstellungen deines Browsers.'}</p>
            {isAndroid && (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void openPermissionSettings()}>
                Android-Einstellungen öffnen
              </button>
            )}
          </>
        )}
        {error && <p role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
        {error && !prefs && <button type="button" className="btn btn-secondary" onClick={retry}>Erneut versuchen</button>}
      </div>

      <div className="mt-6 grid gap-2">
        <button type="button" className="btn btn-primary min-h-11 justify-center" disabled={!ready || (!selection.messages_enabled && !selection.vertretungsplan_enabled)} onClick={() => void confirm()}>
          {busy ? 'Bitte warten …' : deviceSubscribed ? 'Auswahl speichern' : 'Auswahl aktivieren'}
        </button>
        <button type="button" className="btn btn-ghost min-h-11 justify-center" disabled={busy} onClick={onFinish}>
          {deviceSubscribed ? 'Zum Dashboard' : 'Jetzt nicht'}
        </button>
      </div>
    </div>
  );
}
