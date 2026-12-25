const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const compiled = ts.transpileModule(fs.readFileSync('src/utils/timetableRefresh.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const loaded = { exports: {} };
vm.runInNewContext(compiled, { module: loaded, exports: loaded.exports });
const { createTimetableRefreshTracker } = loaded.exports;

const tracker = createTimetableRefreshTracker();
assert.equal(tracker.shouldRefresh(0), false);

// An explicit refresh remains pending while its request is aborted and replaced.
assert.equal(tracker.shouldRefresh(1), true);
assert.equal(tracker.shouldRefresh(1), true);
tracker.markSuccessful(1);
assert.equal(tracker.shouldRefresh(1), false);

// An older response cannot clear a newer pending refresh.
assert.equal(tracker.shouldRefresh(3), true);
tracker.markSuccessful(2);
assert.equal(tracker.shouldRefresh(3), true);
tracker.markSuccessful(3);
assert.equal(tracker.shouldRefresh(3), false);

tracker.markSuccessful(2);
assert.equal(tracker.shouldRefresh(3), false, 'late completion cannot roll back a newer success');
