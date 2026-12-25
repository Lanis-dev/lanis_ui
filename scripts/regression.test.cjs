// Share the TypeScript compiler across VM-based checks. Keep suites that
// replace process globals (school cache) or spawn deployment tools separate.
const { test } = require('node:test');

test('status-label', () => require('./test-status-label.cjs'));
test('global-search', () => require('./test-global-search.cjs'));
test('format-duration', () => require('./test-format-duration.cjs'));
test('homework-preferences', () => require('./test-homework-preferences.cjs'));
test('video-room', () => require('./test-video-room.cjs'));
test('safe-http-url', () => require('./test-safe-http-url.cjs'));
test('download-filename', () => require('./test-download-filename.cjs'));
test('timetable-colours', () => require('./test-timetable-colours.cjs'));
test('timetable-exams', () => require('./test-timetable-exams.cjs'));
test('timetable-focus', () => require('./test-timetable-focus.cjs'));
test('timetable-refresh', () => require('./test-timetable-refresh.cjs'));

// These files register their own asynchronous tests.
require('./test-global-search-lifecycle.cjs');
require('./test-account-data.cjs');
require('./test-logout-cache.cjs');
require('./test-module-prefetch.cjs');
require('./test-resource-cache.cjs');
require('./test-agent-backend.cjs');
require('./test-submission-transfers.cjs');
