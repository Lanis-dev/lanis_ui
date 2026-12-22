const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { test } = require('node:test');

function runtime(signedIn = true) {
  const hooks = [], listeners = new Map(), calls = [], widgetPreferences = [], appearances = [];
  let preferencesLoading = false;
  let preferences = { appearance: { theme_mode: 'dark', theme_color: '#123456', secondary_theme_color: '#047857' }, timetable: { show_substitutions: true, class_colors: {} } };
  let cursor = 0, launchReads = 0, removed = 0;
  let route = '/dashboard', authenticated = signedIn;
  let popupOpen = false;
  const react = {
    useRef(value) { const i = cursor++; return hooks[i] ||= { current: value }; },
    useState(value) { cursor++; return [value, () => {}]; },
    useEffect(effect, deps) {
      const i = cursor++, previous = hooks[i];
      if (previous && deps.every((value, j) => Object.is(value, previous.deps[j]))) return;
      previous?.cleanup?.();
      hooks[i] = { deps, cleanup: effect() };
    },
  };
  const context = {
    exports: {}, URL, Event,
    window: { history: { state: {} }, location: { origin: 'https://localhost' }, dispatchEvent: () => true },
    document: { addEventListener() {}, removeEventListener() {} },
    require(name) {
      if (name === 'react') return react;
      if (name === 'react-router-dom') return {
        useLocation: () => ({ pathname: route }),
        // BrowserRouter's navigate identity changes when its location changes.
        useNavigate: () => { const from = route; return target => calls.push({ from, target }); },
      };
      if (name === '@capacitor/app') return { App: {
        async addListener(name, callback) {
          listeners.set(name, callback);
          return { remove: async () => { removed++; listeners.delete(name); } };
        },
        async getLaunchUrl() { launchReads++; return { url: 'https://localhost/timetable' }; },
      } };
      if (name === '@capacitor/browser') return { Browser: {} };
      if (name.endsWith('/useSchoolDistrict')) return { useSchoolDistrict: () => '14' };
      if (name.endsWith('/hessenHolidays')) return { widgetHolidays: district => [district] };
      if (name.endsWith('/AuthContext')) return { useAuth: () => ({ isAuthenticated: authenticated, token: authenticated ? 'test' : null }) };
      if (name.endsWith('/PreferencesContext')) return { usePreferences: () => ({ preferences, isLoading: preferencesLoading }) };
      if (name.endsWith('/ThemeContext')) return { useTheme: () => ({ isDark: false, themeColor: '#f43f5e', themeMode: 'light' }) };
      if (name.endsWith('/native')) return { isAndroid: true, LanisNative: { async sync() {}, async setAppearance(value) { appearances.push(value); }, async setWidgetPreferences(value) { widgetPreferences.push(value); } } };
      if (name.endsWith('/authStorage')) return { async flushAuthStorage() {}, authStorage: { getItem: () => 'test-owner' } };
      if (name.endsWith('/links')) return { nativeRoute: value => new URL(value).pathname };
      if (name.endsWith('/themeAssets')) return { getThemeAssetName: () => "ruby" };
      if (name.endsWith('/inputPopups')) return { dismissInputPopup: () => popupOpen };
      throw new Error(`Unexpected import: ${name}`);
    },
  };
  const source = fs.readFileSync(path.join(__dirname, '../src/components/android/AndroidRuntime.tsx'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React } }).outputText, context);
  function render(nextRoute = route, nextAuthenticated = authenticated) {
    route = nextRoute; authenticated = nextAuthenticated; cursor = 0;
    context.exports.default();
  }
  return { render, calls, listeners, widgetPreferences, appearances, setPopupOpen(value) { popupOpen = value; }, setLoading(value) { preferencesLoading = value; }, setPreferences(value) { preferences = { ...value, appearance: value.appearance || preferences.appearance }; }, get launchReads() { return launchReads; }, get removed() { return removed; } };
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('Android back dismisses an input popup before navigating or closing its parent', async () => {
  const r = runtime();
  r.render(); await settle();
  r.calls.length = 0;
  r.setPopupOpen(true);
  r.listeners.get('backButton')();
  assert.deepEqual(r.calls, []);
});

test('widget launch is consumed once and subsequent navigation stays on the selected page', async () => {
  const r = runtime();
  r.render(); await settle();
  assert.deepEqual(r.calls.map(call => call.target), ['/timetable']);
  r.render('/timetable'); await settle();
  r.render('/messages'); await settle();
  r.render('/dashboard'); await settle();
  assert.equal(r.launchReads, 1);
  assert.equal(r.removed, 0, 'route changes must not replace native listeners');
  assert.equal(r.calls.length, 1, 'the launch URL must not pull navigation back');
  r.listeners.get('appUrlOpen')({ url: 'https://localhost/courses/123' });
  assert.deepEqual(r.calls.at(-1), { from: '/dashboard', target: '/courses/123' });
});

test('a signed-out launch waits for login and is not replayed after leaving the destination', async () => {
  const r = runtime(false);
  r.render('/login'); await settle();
  assert.equal(r.calls.length, 0);
  r.render('/dashboard', true); await settle();
  assert.deepEqual(r.calls.map(call => call.target), ['/timetable']);
  r.render('/timetable'); await settle();
  r.render('/messages'); await settle();
  assert.equal(r.launchReads, 1);
  assert.equal(r.calls.length, 1);
});


test('widget preferences follow changes and remain account-owned outside demo mode', async () => {
  const r = runtime();
  r.render(); await settle();
  assert.equal(r.widgetPreferences.length, 1);
  assert.equal(r.widgetPreferences[0].holidays[0], '14');
  assert.equal(r.widgetPreferences[0].owner, 'test-owner');
  assert.equal(r.widgetPreferences[0].showSubstitutions, true);
  r.setPreferences({ timetable: { show_substitutions: false, pre_break_dismissal: "third", class_colors: { 'subject:mathe': '#123456' } } });
  r.render(); await settle();
  assert.equal(r.widgetPreferences.at(-1).showSubstitutions, false);
  assert.equal(r.widgetPreferences.at(-1).earlyDismissal, true);
  assert.equal(r.widgetPreferences.at(-1).classColors['subject:mathe'], '#123456');
  const count = r.widgetPreferences.length;
  r.setPreferences({ timetable: { show_substitutions: true, class_colors: {} } });
  r.render('/demo/timetable'); await settle();
  assert.equal(r.widgetPreferences.length, count, 'demo previews must not change home-screen widgets');
  r.render('/login', false); await settle();
  assert.equal(r.widgetPreferences.length, count, 'signed-out defaults must not replace account preferences');
});


test('stored account colours override a stale Ruby WebView theme, including appearance-only changes', async () => {
  const r = runtime();
  r.setLoading(true); r.render(); await settle();
  assert.equal(r.widgetPreferences.length, 0);
  assert.equal(r.appearances.length, 0, 'startup defaults must not overwrite saved appearance');
  r.setLoading(false); r.render(); await settle();
  assert.equal(r.widgetPreferences.at(-1).appearance.theme_color, '#123456');
  assert.equal(r.widgetPreferences.at(-1).appearance.theme_mode, 'dark');
  assert.equal(r.appearances.at(-1).accent, '#123456');
  assert.equal(r.appearances.at(-1).dark, true);
  r.setPreferences({ appearance: { theme_color: '#19a987', theme_mode: 'oled', secondary_theme_color: '#047857' }, timetable: { show_substitutions: true, class_colors: {} } });
  r.render(); await settle();
  assert.equal(r.widgetPreferences.at(-1).appearance.theme_color, '#19a987');
  assert.equal(r.appearances.at(-1).accent, '#19a987');
  assert.equal(r.appearances.at(-1).oled, true);
});

async function notificationToggle({
  accountEnabled, deviceEnabled, registrationFails = false, loadFails = false, changeCategory = false,
  selection, permissionGranted = true,
}) {
  let cursor = 0;
  let mounted = false;
  const state = [];
  const actions = [];
  const jsx = (type, props) => ({ type, props });
  const context = {
    exports: {}, AbortController,
    window: { location: { pathname: '/settings/notifications' }, addEventListener() {} },
    require(name) {
      if (name.endsWith("/analytics/client")) return { capture() {} };
      if (name === 'react') return {
        useState(initial) {
          const index = cursor++;
          if (!(index in state)) state[index] = initial;
          return [state[index], value => { state[index] = typeof value === 'function' ? value(state[index]) : value; }];
        },
        useEffect(callback) { if (!mounted) callback(); },
        useRef: initial => ({ current: initial }),
      };
      if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
      if (name === '@capacitor/app') return { App: { addListener: async () => ({ remove() {} }) } };
      if (name.endsWith('/AuthContext')) return { useAuth: () => ({ token: 'test' }) };
      if (name.endsWith('/PreferencesContext')) return { usePreferences: () => ({ preferences: { vertretungsplan: { class_override: '' } } }) };
      if (name.endsWith('/androidNavigation')) return {
        useAndroidTabs: () => [[], () => {}],
        useAndroidTabLabels: () => [true, () => {}],
      };
      if (name.endsWith('/SettingsSwitch')) return { default: 'SettingsSwitch' };
      if (name.endsWith('/native')) return { isAndroid: true, LanisNative: {
        async getStatus() { return { pushConfigured: true, notificationsEnabled: deviceEnabled, notificationsAllowed: true }; },
        async setNotifications({ enabled }) {
          actions.push(['device', enabled]);
          if (enabled && registrationFails) throw Error('Registration failed');
          return { pushConfigured: true, notificationsEnabled: enabled && permissionGranted, notificationsAllowed: permissionGranted };
        },
      } };
      if (name.endsWith('/api')) return { notificationsAPI: {
        async getAndroidConfig() { return { success: true, configured: true }; },
        async getPreferences() {
          if (loadFails) throw Error('Preferences unavailable');
          return { success: true, preferences: { enabled: accountEnabled, messages_enabled: true } };
        },
        async updatePreferences(token, preferences) {
          actions.push(['account', preferences.enabled, preferences.vertretungsplan_enabled ?? false]);
          if (selection) assert.equal(preferences.messages_enabled, selection.messages_enabled);
          return { success: true, preferences };
        },
      } };
      return {};
    },
  };
  const source = fs.readFileSync(path.join(__dirname, '../src/components/settings/NotificationSettings.tsx'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, context);
  const render = () => {
    cursor = 0;
    const tree = selection ? context.exports.usePushNotifications() : context.exports.default();
    mounted = true;
    return tree;
  };
  const target = changeCategory ? 'Änderungen im Vertretungsplan'
    : 'Push Benachrichtigungen';
  const findControl = node => {
    if (Array.isArray(node)) return node.map(findControl).find(Boolean);
    if (node?.props?.label === target || (node?.type === 'button' && node.props.children === target)) return node.props;
    return node?.props && findControl(node.props.children);
  };
  render();
  await settle();
  if (selection) return { activated: await render().activate(selection), actions };
  const control = findControl(render());
  assert.ok(control);
  assert.notEqual(control.disabled, true);
  if (!changeCategory) assert.equal(control.checked, deviceEnabled);
  (control.onClick ?? control.onChange)();
  await settle();
  return actions;
}

test('Android opt-out updates only the device even if the account request fails', async () => {
  for (const loadFails of [false, true]) {
    assert.deepEqual(await notificationToggle({ accountEnabled: true, deviceEnabled: true, loadFails }), [['device', false]]);
  }
});

test('Android opts the account in only after the device registers', async () => {
  for (const accountEnabled of [false, true]) {
    assert.deepEqual(await notificationToggle({ accountEnabled, deviceEnabled: false, registrationFails: true }),
      [['device', true], ['device', false]]);
  }
  assert.deepEqual(await notificationToggle({ accountEnabled: true, deviceEnabled: false }), [['device', true]]);
  assert.deepEqual(await notificationToggle({ accountEnabled: false, deviceEnabled: false }),
    [['device', true], ['account', true, false]]);
});

test('changing a notification category saves it immediately', async () => {
  assert.deepEqual(await notificationToggle({ accountEnabled: true, deviceEnabled: true, changeCategory: true }),
    [['account', true, true]]);
});

test('onboarding saves the selected topics after registering the device', async () => {
  const selection = { messages_enabled: false, vertretungsplan_enabled: true };
  assert.deepEqual(await notificationToggle({ accountEnabled: false, deviceEnabled: false, selection }), {
    activated: true,
    actions: [['device', true], ['account', true, true]],
  });
  assert.deepEqual(await notificationToggle({ accountEnabled: true, deviceEnabled: true, selection }), {
    activated: true,
    actions: [['account', true, true]],
  });
});

test('onboarding leaves account settings alone if permission is denied or no topics are selected', async () => {
  const selection = { messages_enabled: false, vertretungsplan_enabled: true };
  assert.deepEqual(await notificationToggle({ accountEnabled: false, deviceEnabled: false, selection, permissionGranted: false }), {
    activated: false,
    actions: [['device', true]],
  });
  assert.deepEqual(await notificationToggle({
    accountEnabled: false, deviceEnabled: false, selection: { ...selection, vertretungsplan_enabled: false },
  }), { activated: false, actions: [] });
});
