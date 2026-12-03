import { App } from '@capacitor/app';
import { BellAlertIcon, BellIcon } from '@heroicons/react/24/outline';
import { useEffect, useRef, useState } from 'react';
import { capture } from '../../analytics/client';
import { useAuth } from '../../contexts/AuthContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { isAndroid, LanisNative } from '../../platform/native';
import { notificationsAPI } from '../../services/api';
import type { NotificationPreferences } from '../../types';
import { browserPushKeyMatches, decodeBrowserPushKey, repairBrowserPushRegistration } from '../../utils/browserPush';
import SettingsSwitch from './SettingsSwitch';

const topics = [
  { key: 'messages_enabled', label: 'Neue Nachrichten', description: 'Wenn dir jemand im Schulportal schreibt.' },
  { key: 'vertretungsplan_enabled', label: 'Änderungen im Vertretungsplan' },
  { key: 'show_preview', label: 'Inhaltsvorschau', description: 'Zeigt Inhalte direkt in der Benachrichtigung, auch auf dem Sperrbildschirm.' },
] as const;

const webPushSupported = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;

async function getWebPushManager() {
  const registration = await navigator.serviceWorker.getRegistration()
    ?? await navigator.serviceWorker.register('/sw.js');
  return (registration.active ? registration : await navigator.serviceWorker.ready).pushManager;
}

export default function NotificationSettings() {
  const { token } = useAuth();
  const { preferences } = usePreferences();
  const selectedClass = preferences.vertretungsplan.class_override.trim();
  const supported = isAndroid || webPushSupported();
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [configured, setConfigured] = useState(false);
  const [publicKey, setPublicKey] = useState('');
  const [deviceEnabled, setDeviceEnabled] = useState(false);
  const [permissionAllowed, setPermissionAllowed] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const running = useRef(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const refreshDevice = async (reconcileWeb = false) => {
      if (!supported || running.current) return;
      if (isAndroid) {
        const status = await LanisNative.getStatus();
        if (!active || running.current) return;
        setDeviceEnabled(status.notificationsEnabled);
        setPermissionAllowed(status.notificationsAllowed);
        if (status.notificationsAllowed) setPermissionDenied(false);
      } else {
        const registration = await navigator.serviceWorker.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        const result = reconcileWeb && token && subscription
          ? await repairBrowserPushRegistration(token, controller.signal, () => active && !running.current).catch(() => 'retry')
          : undefined;
        if (!active || running.current) return;
        setDeviceEnabled(Boolean(subscription) && result !== 'retry');
        setPermissionAllowed(Notification.permission === 'granted');
        setPermissionDenied(Notification.permission === 'denied');
      }
    };
    const refresh = () => { void refreshDevice().catch(() => {}); };
    const listener = isAndroid ? App.addListener('appStateChange', state => { if (state.isActive) refresh(); }) : undefined;
    window.addEventListener('focus', refresh);

    const load = async () => {
      setLoading(true);
      setError('');
      setPrefs(null);
      setConfigured(false);
      setPublicKey('');
      try {
        if (!token || !supported) return;
        await refreshDevice();
        if (!active) return;
        const [config, response, device] = await Promise.all([
          isAndroid ? notificationsAPI.getAndroidConfig(token) : notificationsAPI.getConfig(token, controller.signal),
          notificationsAPI.getPreferences(token, controller.signal),
          isAndroid ? LanisNative.getStatus() : undefined,
        ]);
        if (!config.success || !response.success) throw new Error();
        if (!isAndroid && config.configured && response.preferences.enabled) await refreshDevice(true);
        if (!active) return;
        setPrefs(response.preferences);
        const key = 'public_key' in config && typeof config.public_key === 'string' ? config.public_key : '';
        setConfigured(config.configured && (isAndroid ? Boolean(device?.pushConfigured) : Boolean(key)));
        setPublicKey(key);
      } catch {
        if (active) setError('Die Einstellungen konnten nicht geladen werden. Prüfe deine Verbindung.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
      window.removeEventListener('focus', refresh);
      void listener?.then(handle => handle.remove());
    };
  }, [token, supported, loadAttempt]);

  const active = Boolean(prefs?.enabled && deviceEnabled && permissionAllowed);

  const run = async (action: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Die Änderung konnte nicht gespeichert werden.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const save = async (next: NotificationPreferences) => {
    const response = await notificationsAPI.updatePreferences(token!, {
      ...next,
      vertretungsplan_class_mode: selectedClass ? 'selected' : 'own',
      vertretungsplan_classes: selectedClass ? [selectedClass] : [],
    });
    if (!response.success) throw new Error('Die Einstellungen konnten nicht gespeichert werden.');
    setPrefs(response.preferences);
    void capture('settings_updated', { section: 'notifications' });
  };

  const activate = async () => {
    if (!prefs || !token) return;
    let subscription: PushSubscription | null = null;
    try {
      if (isAndroid) {
        const status = await LanisNative.setNotifications({ enabled: true });
        setPermissionAllowed(status.notificationsAllowed);
        setPermissionDenied(!status.notificationsAllowed);
        if (!status.notificationsAllowed) return;
        if (!status.notificationsEnabled) throw new Error('Dieses Gerät konnte nicht für Benachrichtigungen registriert werden.');
      } else {
        const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        setPermissionAllowed(permission === 'granted');
        setPermissionDenied(permission === 'denied');
        if (permission !== 'granted') return;
        const manager = await getWebPushManager();
        const key = decodeBrowserPushKey(publicKey);
        subscription = await manager.getSubscription();
        if (subscription && !browserPushKeyMatches(subscription, key)) {
          await subscription.unsubscribe();
          subscription = null;
        }
        subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        const { keys } = subscription.toJSON();
        if (!keys?.p256dh || !keys.auth) throw new Error('Der Browser konnte kein gültiges Push-Abo erstellen.');
        const result = await notificationsAPI.registerSubscription(token, {
          endpoint: subscription.endpoint,
          keys: { p256dh: keys.p256dh, auth: keys.auth },
        });
        if (!result.success) throw new Error('Der Browser konnte nicht für Benachrichtigungen registriert werden.');
      }
      if (!prefs.enabled) {
        await save({ ...prefs, enabled: true, messages_enabled: prefs.messages_enabled || !prefs.vertretungsplan_enabled });
      }
      setDeviceEnabled(true);
    } catch (failure) {
      if (isAndroid) {
        const status = await LanisNative.getStatus().catch(() => null);
        if (status) {
          setPermissionAllowed(status.notificationsAllowed);
          setPermissionDenied(!status.notificationsAllowed);
        }
        await LanisNative.setNotifications({ enabled: false }).catch(() => {});
      }
      if (subscription) {
        await Promise.allSettled([
          notificationsAPI.unregisterSubscription(token, subscription.endpoint),
          subscription.unsubscribe(),
        ]);
      }
      setDeviceEnabled(false);
      throw failure;
    }
  };

  const deactivate = async () => {
    if (isAndroid) {
      const status = await LanisNative.setNotifications({ enabled: false });
      setDeviceEnabled(status.notificationsEnabled);
      return;
    }
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      setDeviceEnabled(false);
      const result = await notificationsAPI.unregisterSubscription(token!, subscription.endpoint);
      if (!result.success) throw new Error('Das Push-Abo konnte nicht vom Server entfernt werden.');
    }
    setDeviceEnabled(false);
  };

  const sendTest = async () => {
    const result = await notificationsAPI.sendTest(token!);
    if (!result.success) throw new Error('Die Testbenachrichtigung konnte nicht gesendet werden.');
    setNotice('Testbenachrichtigung gesendet.');
  };

  const Icon = active ? BellAlertIcon : BellIcon;
  return (
    <div className="space-y-5">
      <section className="card space-y-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary-50 p-2.5 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="item-title">Dieses Gerät</h2>
            <p className="mt-1 text-sm text-surface-500" role="status">
              {loading ? 'Einstellungen werden geladen …' : active ? 'Benachrichtigungen sind aktiv.' : 'Benachrichtigungen sind aus.'}
            </p>
          </div>
        </div>
        {!supported && <p className="text-sm text-surface-500">Dieser Browser unterstützt keine Benachrichtigungen. Auf iPhone und iPad kannst du Lanis zuerst zum Home-Bildschirm hinzufügen.</p>}
        {supported && prefs && !configured && <p className="text-sm text-surface-500">Benachrichtigungen sind hier derzeit nicht verfügbar.</p>}
        {permissionDenied && (
          <p className="text-sm text-surface-500">
            {isAndroid ? 'Erlaube Benachrichtigungen in den Android-Einstellungen. Kehre danach hierher zurück.' : 'Erlaube Benachrichtigungen in den Website-Einstellungen deines Browsers.'}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {permissionDenied && isAndroid && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void run(() => LanisNative.openNotificationSettings())}>Android-Einstellungen öffnen</button>}
          {configured && !permissionDenied && !active && <button type="button" className="btn btn-primary" disabled={loading || busy} onClick={() => void run(activate)}>{busy ? 'Wird aktiviert …' : 'Benachrichtigungen aktivieren'}</button>}
          {active && <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void run(sendTest)}>Test senden</button>}
          {deviceEnabled && <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void run(deactivate)}>Auf diesem Gerät deaktivieren</button>}
          {error && !prefs && <button type="button" className="btn btn-secondary" onClick={() => setLoadAttempt(loadAttempt + 1)}>Erneut versuchen</button>}
        </div>
      </section>

      {prefs?.enabled && (
        <section className="card">
          <h2 className="item-title">Was möchtest du erhalten?</h2>
          <p className="mt-1 text-sm text-surface-500">Diese Auswahl gilt für alle Geräte mit deinem Lanis-Konto. Änderungen werden automatisch gespeichert.</p>
          <div className="mt-3 divide-y divide-surface-100 dark:divide-surface-800">
            {topics.map(topic => {
              const lastCategory = topic.key === 'messages_enabled' && prefs.messages_enabled && !prefs.vertretungsplan_enabled
                || topic.key === 'vertretungsplan_enabled' && prefs.vertretungsplan_enabled && !prefs.messages_enabled;
              return (
                <div key={topic.key} className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-sm font-medium">{topic.label}</p>
                    <p className="mt-1 text-xs text-surface-500">
                      {'description' in topic ? topic.description : selectedClass ? `Für die Klasse ${selectedClass}.` : 'Für deine automatisch erkannte Klasse.'}
                    </p>
                  </div>
                  <SettingsSwitch label={topic.label} checked={prefs[topic.key]} disabled={busy || lastCategory} onChange={() => void run(() => save({ ...prefs, [topic.key]: !prefs[topic.key] }))} />
                </div>
              );
            })}
          </div>
          <p className="text-xs text-surface-500" role="status">{busy ? 'Änderung wird verarbeitet …' : 'Mindestens eine Benachrichtigungsart bleibt ausgewählt.'}</p>
        </section>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}
      {notice && <p role="status" className="rounded-xl bg-primary-50 p-3 text-sm text-primary-800 dark:bg-primary-950 dark:text-primary-200">{notice}</p>}
    </div>
  );
}
