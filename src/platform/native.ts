import { Capacitor, registerPlugin } from '@capacitor/core';
import type { TimetableResponse, UserPreferences } from '../types';

export const isAndroid = Capacitor.getPlatform() === 'android';
// Preview only changes presentation; it never enables native APIs in a browser.
export const androidPresentation = isAndroid || (import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('android-preview'));

export interface DeviceStatus {
  lessonProgressSupported: boolean;
  glyphSupported: boolean;
  glyphLessonsEnabled: boolean;
  glyphBreaksEnabled: boolean;
  glyphBeforeEndMinutes: number;
  glyphPromotionAllowed: boolean;
  signedIn: boolean;
  appLockEnabled: boolean;
  appLockAvailable: boolean;
  lastUpdated: number;
  syncError: string;
  notificationsAllowed: boolean;
  notificationsEnabled: boolean;
  pushConfigured: boolean;
  widgetPinSupported: boolean;
  version: string;
}
export type WidgetKind = 'today' | 'changes';
export interface NativeSession { [key: string]: string }

export interface SchoolAppLaunch {
  url: string;
  cookies: {
    origin: string;
    name: string;
    value: string;
    same_site: 'Strict' | 'Lax' | 'None';
  }[];
}

interface LanisNativePlugin {
  schoolMode(options?: { config: SchoolConfig }): Promise<SchoolStatus>;
  openSchoolSettings(options: { screen: "access" | "exact" | "modes" }): Promise<void>;
  openSchoolApp(options: SchoolAppLaunch): Promise<void>;
  setLessonProgress(options: { enabled: boolean; breaks: boolean; beforeEndMinutes?: number }): Promise<DeviceStatus>;
  openGlyphSettings(): Promise<void>;
  openProgressSettings(): Promise<void>;
  setAppLock(options: { enabled: boolean }): Promise<DeviceStatus>;
  openFile(options: { uri: string; mimeType: string }): Promise<void>;
  getSession(): Promise<{ values: NativeSession; backend?: string }>;
  saveSession(options: { values: NativeSession; backend: string }): Promise<void>;
  clearSession(): Promise<void>;
  getStatus(): Promise<DeviceStatus>;
  sync(): Promise<DeviceStatus>;
  setAppearance(options: { dark: boolean; oled: boolean; accent: string; theme: string; themeMode: 'system' | 'light' | 'dark' | 'oled' }): Promise<void>;
  setWidgetPreferences(options: { holidays: ReturnType<typeof import('../utils/hessenHolidays').widgetHolidays>; appearance: UserPreferences['appearance']; owner: string; earlyDismissal: number | null; dismissalPending: boolean; showSubstitutions: boolean; classColors: Record<string, string> }): Promise<void>;
  pinWidget(options: { kind: WidgetKind }): Promise<{ requested: boolean }>;
  saveTimetable(options: { data: TimetableResponse; owner: string }): Promise<void>;
  getTimetable(): Promise<{ data?: TimetableResponse; updatedAt: number }>;
  setNotifications(options: { enabled: boolean }): Promise<DeviceStatus>;
  openNotificationSettings(): Promise<void>;
}
export const LanisNative = registerPlugin<LanisNativePlugin>('LanisNative');

export interface SchoolConfig {
  skipDate?: string;
  enabled: boolean;
  days: number;
  before: number;
  after: number;
  gap: number;
  calls: number;
  messages: number;
  repeat: boolean;
  alarms: boolean;
  media: boolean;
  events: boolean;
  reminders: boolean;
  popups: boolean;
  ambient: boolean;
}
export interface SchoolStatus {
  today?: string;
  unsupported?: boolean;
  config: Partial<SchoolConfig>;
  access: boolean;
  exact: boolean;
  missing?: boolean;
  disabled?: boolean;
  scheduled?: boolean;
  boundary?: number;
}
