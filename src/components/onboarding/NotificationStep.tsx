import { CalendarDaysIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline';
import { isAndroid } from '../../platform/native';
import type { usePushNotifications, NotificationTopics } from '../settings/NotificationSettings';

const topics = [
  { key: 'messages_enabled', title: 'Neue Nachrichten', description: 'Aus dem Schulportal', icon: ChatBubbleLeftIcon },
  { key: 'vertretungsplan_enabled', title: 'Vertretungsplan', description: 'Änderungen für deine Klasse', icon: CalendarDaysIcon },
] as const;

interface NotificationStepProps {
  push: ReturnType<typeof usePushNotifications>;
  selection: NotificationTopics;
  onChange: (selection: NotificationTopics) => void;
  ready: boolean;
}

export default function NotificationStep({ push, selection, onChange, ready }: NotificationStepProps) {
  const {
    prefs, supported, configured, permissionsBlocked, deviceSubscribed, loading, busy, error,
    openPermissionSettings, retry,
  } = push;

  return (
    <div className="mt-7 sm:mt-0">
      <fieldset aria-label="Benachrichtigungsarten" disabled={!ready} className="grid gap-3 min-[900px]:gap-4">
        {topics.map(({ key, title, description, icon: Icon }) => (
          <label key={key} className={`flex items-center gap-3 rounded-2xl border p-4 transition-colors has-[:enabled]:cursor-pointer ${selection[key] ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-500/15 dark:bg-primary-950/40' : 'border-surface-200 bg-white hover:border-primary-300 dark:border-surface-800 dark:bg-surface-900'}`}>
            <Icon className="h-5 w-5 shrink-0 text-primary-700 dark:text-primary-300" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{title}</span>
              <span className="block text-sm text-surface-500 dark:text-surface-400">{description}</span>
            </span>
            <input
              type="checkbox"
              className="h-5 w-5 shrink-0 accent-primary-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
              checked={selection[key]}
              onChange={event => onChange({ ...selection, [key]: event.target.checked })}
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
    </div>
  );
}
