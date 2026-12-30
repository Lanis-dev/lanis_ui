import { CheckIcon, CalendarDaysIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline';
import { isAndroid } from '../../platform/native';
import type { NotificationTopics, usePushNotifications } from '../settings/NotificationSettings';

const topics = [
  { key: 'messages_enabled', title: 'Neue Nachrichten', description: 'Aus dem Schulportal', icon: ChatBubbleLeftIcon },
  { key: 'vertretungsplan_enabled', title: 'Vertretungsplan', description: 'Änderungen für deine Klasse', icon: CalendarDaysIcon },
] as const;

interface NotificationStepProps {
  push: ReturnType<typeof usePushNotifications>;
  selection: NotificationTopics;
  onChange: (selection: NotificationTopics) => void;
  disabled: boolean;
}

export default function NotificationStep({ push, selection, onChange, disabled }: NotificationStepProps) {
  const {
    prefs, supported, configured, permissionsBlocked, loading, busy, error,
    openPermissionSettings, retry,
  } = push;

  return (
    <div aria-busy={loading || busy}>
      {configured && !permissionsBlocked && <ul className="grid gap-3 min-[900px]:gap-4">
        {topics.map(({ key, title, description, icon: Icon }) => (
          <li key={key}>
            <button
              type="button"
              aria-pressed={selection[key]}
              disabled={disabled}
              onClick={() => onChange({ ...selection, [key]: !selection[key] })}
              className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:opacity-60 ${selection[key]
                ? 'border-primary-500 bg-primary-50 ring-2 ring-primary-500/15 dark:bg-primary-950/40'
                : 'border-surface-200 bg-white enabled:hover:border-surface-400 dark:border-surface-800 dark:bg-surface-900 dark:enabled:hover:border-surface-600'}`}
            >
              <Icon className="h-5 w-5 shrink-0 text-primary-700 dark:text-primary-300" aria-hidden="true" />
              <span>
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-surface-500 dark:text-surface-400">{description}</span>
              </span>
              <span aria-hidden="true" className={`ml-auto grid h-5 w-5 shrink-0 place-items-center rounded-md border ${selection[key] ? 'border-primary-700 bg-primary-700 text-white' : 'border-surface-400'}`}>
                {selection[key] && <CheckIcon className="h-4 w-4" />}
              </span>
            </button>
          </li>
        ))}
      </ul>}

      <div className="mt-3 space-y-2 text-sm text-surface-600 empty:mt-0 dark:text-surface-400" aria-live="polite">
        {loading && <p>Benachrichtigungen werden geladen …</p>}
        {!loading && !supported && <p>Dieser Browser unterstützt keine Benachrichtigungen. Auf dem iPhone oder iPad kannst du Lanis zum Home-Bildschirm hinzufügen.</p>}
        {!loading && prefs && !configured && <p>Push-Benachrichtigungen sind derzeit nicht verfügbar.</p>}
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
