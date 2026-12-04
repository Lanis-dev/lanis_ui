import { CalendarDaysIcon, ChatBubbleLeftIcon } from '@heroicons/react/24/outline';
import { isAndroid } from '../../platform/native';
import type { usePushNotifications } from '../settings/NotificationSettings';

const topics = [
  { key: 'messages_enabled', title: 'Neue Nachrichten', description: 'Aus dem Schulportal', icon: ChatBubbleLeftIcon },
  { key: 'vertretungsplan_enabled', title: 'Vertretungsplan', description: 'Änderungen für deine Klasse', icon: CalendarDaysIcon },
] as const;

export default function NotificationStep({ push }: { push: ReturnType<typeof usePushNotifications> }) {
  const {
    prefs, supported, configured, permissionsBlocked, loading, busy, error,
    openPermissionSettings, retry,
  } = push;

  return (
    <div className="mt-7 sm:mt-0">
      <ul className="grid gap-3 min-[900px]:gap-4">
        {topics.map(({ key, title, description, icon: Icon }) => (
          <li key={key} className="flex items-center gap-3 rounded-2xl border border-surface-200 bg-white p-4 dark:border-surface-800 dark:bg-surface-900">
            <Icon className="h-5 w-5 shrink-0 text-primary-700 dark:text-primary-300" aria-hidden="true" />
            <div>
              <p className="font-medium">{title}</p>
              <p className="text-sm text-surface-500 dark:text-surface-400">{description}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-3 space-y-2 text-sm text-surface-600 empty:mt-0 dark:text-surface-400" aria-live="polite">
        {loading && <p>Benachrichtigungen werden geladen …</p>}
        {!loading && !supported && <p>Push-Benachrichtigungen sind in diesem Browser nicht verfügbar.</p>}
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
